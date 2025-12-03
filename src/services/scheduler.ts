import cron from 'node-cron';
import { Client } from 'discord.js';
import { db } from './database.js';
import { logger } from '../lib/logger.js';

class SchedulerService {
  private client?: Client;

  init(client: Client) {
    this.client = client;

    // Run every minute to check for pending jobs
    cron.schedule('* * * * *', () => {
      void this.processPendingJobs();
    });

    logger.info('Scheduler service initialized');
  }

  private async processPendingJobs() {
    try {
      const jobs = await db.getPendingJobs();

      for (const job of jobs) {
        await this.executeJob(job);
      }
    } catch (error) {
      logger.error('Error processing scheduled jobs:', error);
    }
  }

  private async executeJob(job: any) {
    if (!this.client) return;

    try {
      const guild = this.client.guilds.cache.get(job.guildId);
      if (!guild) {
        logger.warn(`Guild ${job.guildId} not found for job ${job.id}`);
        await db.markJobExecuted(job.id);
        return;
      }

      switch (job.jobType) {
        case 'unmute':
          await this.handleUnmute(guild, job);
          break;
        case 'unban':
          await this.handleUnban(guild, job);
          break;
        default:
          logger.warn(`Unknown job type: ${job.jobType}`);
      }

      await db.markJobExecuted(job.id);
      logger.info(`Executed scheduled job: ${job.jobType} for user ${job.targetId} in guild ${job.guildId}`);
    } catch (error) {
      logger.error(`Failed to execute job ${job.id}:`, error);
      // Mark as executed anyway to avoid infinite retries
      await db.markJobExecuted(job.id);
    }
  }

  private async handleUnmute(guild: any, job: any) {
    try {
      const member = await guild.members.fetch(job.targetId);
      if (!member) return;

      // Remove timeout
      await member.timeout(null, 'Automatic unmute - duration expired');

      // Deactivate infraction
      if (job.payload) {
        const payload = JSON.parse(job.payload);
        if (payload.infractionId) {
          await db.deactivateInfraction(payload.infractionId);
        }
      }
    } catch (error) {
      logger.error(`Failed to unmute user ${job.targetId}:`, error);
    }
  }

  private async handleUnban(guild: any, job: any) {
    try {
      await guild.members.unban(job.targetId, 'Automatic unban - duration expired');

      // Deactivate infraction
      if (job.payload) {
        const payload = JSON.parse(job.payload);
        if (payload.infractionId) {
          await db.deactivateInfraction(payload.infractionId);
        }
      }
    } catch (error) {
      logger.error(`Failed to unban user ${job.targetId}:`, error);
    }
  }
}

export const scheduler = new SchedulerService();
