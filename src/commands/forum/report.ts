import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from 'discord.js';
import { db } from '../../services/database.js';
import { loggingService } from '../../services/logging.js';

export default {
  data: new SlashCommandBuilder()
    .setName('report')
    .setDescription('Report a message or user to moderators')
    .addStringOption(option => option.setName('reason').setDescription('Reason for the report').setRequired(true))
    .addStringOption(option =>
      option
        .setName('message_link')
        .setDescription('Link to the message (right-click > Copy Message Link)')
        .setRequired(false)
    )
    .addUserOption(option => option.setName('user').setDescription('User to report').setRequired(false)),

  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild) {
      return interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
    }

    const reason = interaction.options.getString('reason', true);
    const messageLink = interaction.options.getString('message_link');
    const reportedUser = interaction.options.getUser('user');

    if (!messageLink && !reportedUser) {
      return interaction.reply({
        content: '❌ Please provide either a message link or a user to report.',
        ephemeral: true,
      });
    }

    try {
      // Parse message link if provided
      let messageId: string | undefined;
      let channelId = interaction.channelId;

      if (messageLink) {
        const linkMatch = messageLink.match(/channels\/\d+\/(\d+)\/(\d+)/);
        if (linkMatch) {
          channelId = linkMatch[1];
          messageId = linkMatch[2];
        }
      }

      // Create report
      const report = await db.createReport({
        guildId: interaction.guild.id,
        reporterId: interaction.user.id,
        channelId,
        messageId,
        messageLink: messageLink || undefined,
        reason: reportedUser ? `User report: ${reportedUser.tag} - ${reason}` : reason,
      });

      // Send confirmation to user
      const userEmbed = new EmbedBuilder()
        .setColor(0x00ff00)
        .setTitle('✅ Report Submitted')
        .setDescription('Your report has been submitted to the moderators')
        .addFields({ name: 'Report ID', value: report.id.slice(0, 8) }, { name: 'Status', value: 'Pending review' })
        .setTimestamp();

      await interaction.reply({ embeds: [userEmbed], ephemeral: true });

      // Notify moderators using logging service
      if (reportedUser) {
        await loggingService.logUserReport(
          interaction.guild,
          interaction.user,
          reportedUser,
          reason,
          messageLink || undefined
        );
      } else {
        // If no user specified, still log to mod channel
        const settings = await db.getGuildSettings(interaction.guild.id);
        if (settings?.logChannelId) {
          const logChannel = await interaction.guild.channels.fetch(settings.logChannelId);
          if (logChannel?.isTextBased()) {
            const modEmbed = new EmbedBuilder()
              .setColor(0xffa500)
              .setTitle('📢 New Report')
              .addFields(
                { name: 'Reporter', value: interaction.user.toString(), inline: true },
                { name: 'Report ID', value: report.id.slice(0, 8), inline: true },
                { name: 'Reason', value: reason }
              )
              .setTimestamp();

            if (messageLink) {
              modEmbed.addFields({ name: 'Message Link', value: messageLink });
            }

            await logChannel.send({ embeds: [modEmbed] });
          }
        }
      }
    } catch (error) {
      console.error('Error creating report:', error);
      return interaction.reply({
        content: '❌ Failed to submit report. Please try again.',
        ephemeral: true,
      });
    }
  },
};
