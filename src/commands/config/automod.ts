import { SlashCommandBuilder, ChatInputCommandInteraction, PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import { db, AutoModConfig } from '../../services/database.js';

export default {
  data: new SlashCommandBuilder()
    .setName('automod')
    .setDescription('Configure auto-moderation settings')
    .addSubcommand(subcommand =>
      subcommand
        .setName('spam')
        .setDescription('Configure spam detection')
        .addBooleanOption(option => option.setName('enabled').setDescription('Enable spam detection').setRequired(true))
        .addIntegerOption(option =>
          option
            .setName('limit')
            .setDescription('Max messages per time window')
            .setMinValue(3)
            .setMaxValue(20)
            .setRequired(false)
        )
        .addIntegerOption(option =>
          option
            .setName('window')
            .setDescription('Time window in seconds')
            .setMinValue(1)
            .setMaxValue(60)
            .setRequired(false)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('invites')
        .setDescription('Configure invite link blocking')
        .addBooleanOption(option => option.setName('enabled').setDescription('Block invite links').setRequired(true))
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('badwords')
        .setDescription('Configure bad word filtering')
        .addBooleanOption(option =>
          option.setName('enabled').setDescription('Enable bad word filter').setRequired(true)
        )
        .addStringOption(option =>
          option.setName('words').setDescription('Comma-separated list of words to filter').setRequired(false)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('caps')
        .setDescription('Configure excessive caps detection')
        .addBooleanOption(option => option.setName('enabled').setDescription('Enable caps detection').setRequired(true))
        .addIntegerOption(option =>
          option
            .setName('percentage')
            .setDescription('Max percentage of caps (1-100)')
            .setMinValue(1)
            .setMaxValue(100)
            .setRequired(false)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('mentions')
        .setDescription('Configure mention spam detection')
        .addBooleanOption(option =>
          option.setName('enabled').setDescription('Enable mention spam detection').setRequired(true)
        )
        .addIntegerOption(option =>
          option
            .setName('max')
            .setDescription('Max mentions per message')
            .setMinValue(1)
            .setMaxValue(20)
            .setRequired(false)
        )
    )
    .addSubcommand(subcommand => subcommand.setName('status').setDescription('View current auto-moderation settings'))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild) {
      return interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
    }

    const subcommand = interaction.options.getSubcommand();

    try {
      if (subcommand === 'status') {
        const config = await db.getAutoModConfig(interaction.guild.id);

        const embed = new EmbedBuilder()
          .setColor(0x3498db)
          .setTitle('🛡️ Auto-Moderation Settings')
          .addFields(
            {
              name: 'Spam Detection',
              value: config.spam?.enabled
                ? `✅ Enabled (${config.spam.messageLimit} messages per ${config.spam.timeWindow}s)`
                : '❌ Disabled',
              inline: true,
            },
            {
              name: 'Invite Blocking',
              value: config.invites?.enabled ? '✅ Enabled' : '❌ Disabled',
              inline: true,
            },
            {
              name: 'Bad Words',
              value: config.badWords?.enabled ? `✅ Enabled (${config.badWords.words.length} words)` : '❌ Disabled',
              inline: true,
            },
            {
              name: 'Caps Detection',
              value: config.caps?.enabled ? `✅ Enabled (${config.caps.percentage}% threshold)` : '❌ Disabled',
              inline: true,
            },
            {
              name: 'Mention Spam',
              value: config.mentions?.enabled ? `✅ Enabled (max ${config.mentions.maxMentions})` : '❌ Disabled',
              inline: true,
            }
          )
          .setTimestamp();

        return interaction.reply({ embeds: [embed], ephemeral: true });
      }

      // Get current config
      const currentConfig = await db.getAutoModConfig(interaction.guild.id);
      const enabled = interaction.options.getBoolean('enabled', true);

      const updatedConfig: AutoModConfig = { ...currentConfig };

      switch (subcommand) {
        case 'spam':
          updatedConfig.spam = {
            enabled,
            messageLimit: interaction.options.getInteger('limit') || 5,
            timeWindow: interaction.options.getInteger('window') || 5,
          };
          break;

        case 'invites':
          updatedConfig.invites = {
            enabled,
            whitelist: currentConfig.invites?.whitelist || [],
          };
          break;

        case 'badwords': {
          const wordsInput = interaction.options.getString('words');
          const words = wordsInput
            ? wordsInput
                .split(',')
                .map((w: string) => w.trim())
                .filter(Boolean)
            : currentConfig.badWords?.words || [];

          updatedConfig.badWords = {
            enabled,
            words,
          };
          break;
        }

        case 'caps':
          updatedConfig.caps = {
            enabled,
            percentage: interaction.options.getInteger('percentage') || 70,
          };
          break;

        case 'mentions':
          updatedConfig.mentions = {
            enabled,
            maxMentions: interaction.options.getInteger('max') || 5,
          };
          break;
      }

      await db.updateAutoModConfig(interaction.guild.id, updatedConfig);

      const embed = new EmbedBuilder()
        .setColor(0x00ff00)
        .setTitle('✅ Auto-Moderation Updated')
        .setDescription(`${subcommand.charAt(0).toUpperCase() + subcommand.slice(1)} settings have been updated`)
        .addFields({ name: 'Status', value: enabled ? '✅ Enabled' : '❌ Disabled' })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error('Error configuring automod:', error);
      return interaction.reply({ content: '❌ Failed to update auto-moderation settings.', ephemeral: true });
    }
  },
};
