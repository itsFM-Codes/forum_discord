import { PrismaClient } from '@prisma/client';
import { logger } from '../lib/logger.js';

export const prisma = new PrismaClient();

export interface AutoModConfig {
  spam?: {
    enabled: boolean;
    messageLimit: number;
    timeWindow: number; // seconds
  };
  invites?: {
    enabled: boolean;
    whitelist: string[];
  };
  badWords?: {
    enabled: boolean;
    words: string[];
  };
  caps?: {
    enabled: boolean;
    percentage: number;
  };
  mentions?: {
    enabled: boolean;
    maxMentions: number;
  };
}

class DatabaseService {
  async getGuildSettings(guildId: string) {
    try {
      return await prisma.guildSettings.findUnique({
        where: { guildId },
      });
    } catch (error) {
      logger.error(`Failed to get guild settings for ${guildId}:`, error);
      return null;
    }
  }

  async updateGuildSettings(guildId: string, data: any) {
    try {
      return await prisma.guildSettings.upsert({
        where: { guildId },
        create: { guildId, ...data },
        update: data,
      });
    } catch (error) {
      logger.error(`Failed to update guild settings for ${guildId}:`, error);
      throw error;
    }
  }

  async createInfraction(data: {
    guildId: string;
    userId: string;
    moderatorId: string;
    type: string;
    reason?: string;
    expiresAt?: Date;
  }) {
    try {
      return await prisma.infraction.create({ data });
    } catch (error) {
      logger.error('Failed to create infraction:', error);
      throw error;
    }
  }

  async getInfractions(guildId: string, userId: string, activeOnly = false) {
    try {
      return await prisma.infraction.findMany({
        where: {
          guildId,
          userId,
          ...(activeOnly && { active: true }),
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      logger.error('Failed to get infractions:', error);
      return [];
    }
  }

  async deactivateInfraction(id: string) {
    try {
      return await prisma.infraction.update({
        where: { id },
        data: { active: false },
      });
    } catch (error) {
      logger.error(`Failed to deactivate infraction ${id}:`, error);
      throw error;
    }
  }

  async clearInfractions(guildId: string, userId: string) {
    try {
      return await prisma.infraction.updateMany({
        where: { guildId, userId },
        data: { active: false },
      });
    } catch (error) {
      logger.error('Failed to clear infractions:', error);
      throw error;
    }
  }

  async createReport(data: {
    guildId: string;
    reporterId: string;
    channelId: string;
    messageId?: string;
    messageLink?: string;
    reason: string;
  }) {
    try {
      return await prisma.report.create({ data });
    } catch (error) {
      logger.error('Failed to create report:', error);
      throw error;
    }
  }

  async getReports(guildId: string, status?: string) {
    try {
      return await prisma.report.findMany({
        where: {
          guildId,
          ...(status && { status }),
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      logger.error('Failed to get reports:', error);
      return [];
    }
  }

  async updateReportStatus(id: string, status: string, reviewedBy?: string) {
    try {
      return await prisma.report.update({
        where: { id },
        data: {
          status,
          reviewedBy,
          reviewedAt: new Date(),
        },
      });
    } catch (error) {
      logger.error(`Failed to update report ${id}:`, error);
      throw error;
    }
  }

  async scheduleJob(data: { guildId: string; jobType: string; targetId: string; payload?: string; runAt: Date }) {
    try {
      return await prisma.scheduledJob.create({ data });
    } catch (error) {
      logger.error('Failed to schedule job:', error);
      throw error;
    }
  }

  async getPendingJobs() {
    try {
      return await prisma.scheduledJob.findMany({
        where: {
          executed: false,
          runAt: { lte: new Date() },
        },
      });
    } catch (error) {
      logger.error('Failed to get pending jobs:', error);
      return [];
    }
  }

  async markJobExecuted(id: string) {
    try {
      return await prisma.scheduledJob.update({
        where: { id },
        data: {
          executed: true,
          executedAt: new Date(),
        },
      });
    } catch (error) {
      logger.error(`Failed to mark job ${id} as executed:`, error);
      throw error;
    }
  }

  async getAutoModConfig(guildId: string): Promise<AutoModConfig> {
    try {
      const settings = await this.getGuildSettings(guildId);
      if (settings?.automodConfig) {
        return JSON.parse(settings.automodConfig);
      }
      return {};
    } catch (error) {
      logger.error('Failed to get automod config:', error);
      return {};
    }
  }

  async updateAutoModConfig(guildId: string, config: AutoModConfig) {
    try {
      return await this.updateGuildSettings(guildId, {
        automodEnabled: true,
        automodConfig: JSON.stringify(config),
      });
    } catch (error) {
      logger.error('Failed to update automod config:', error);
      throw error;
    }
  }
}

export const db = new DatabaseService();
