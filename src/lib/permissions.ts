import { GuildMember, PermissionResolvable, PermissionsBitField } from 'discord.js';
import { db } from '../services/database.js';

export async function hasModeratorRole(member: GuildMember): Promise<boolean> {
  // Check if member has administrator permission
  if (member.permissions.has(PermissionsBitField.Flags.Administrator)) {
    return true;
  }

  // Check for specific mod permissions
  const modPermissions: PermissionResolvable[] = [
    PermissionsBitField.Flags.KickMembers,
    PermissionsBitField.Flags.BanMembers,
    PermissionsBitField.Flags.ModerateMembers,
    PermissionsBitField.Flags.ManageMessages,
  ];

  if (member.permissions.has(modPermissions)) {
    return true;
  }

  // Check for configured mod role
  const settings = await db.getGuildSettings(member.guild.id);
  if (settings?.modRoleId) {
    return member.roles.cache.has(settings.modRoleId);
  }

  return false;
}

export function canModerate(moderator: GuildMember, target: GuildMember): boolean {
  // Cannot moderate yourself
  if (moderator.id === target.id) {
    return false;
  }

  // Cannot moderate the guild owner
  if (target.id === target.guild.ownerId) {
    return false;
  }

  // Cannot moderate someone with a higher or equal role
  if (target.roles.highest.position >= moderator.roles.highest.position) {
    return false;
  }

  // Cannot moderate someone with a higher or equal role than the bot
  const botMember = target.guild.members.me;
  if (botMember && target.roles.highest.position >= botMember.roles.highest.position) {
    return false;
  }

  return true;
}

export function hasPermission(member: GuildMember, permission: PermissionResolvable): boolean {
  return member.permissions.has(permission);
}
