import { REST, Routes } from 'discord.js';
import { readdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { config } from 'dotenv';

config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const commands: any[] = [];

// Load commands from all folders
const commandsPath = join(__dirname, 'commands');
const commandFolders = readdirSync(commandsPath);

for (const folder of commandFolders) {
  const folderPath = join(commandsPath, folder);
  const commandFiles = readdirSync(folderPath).filter(file => file.endsWith('.js') || file.endsWith('.ts'));

  for (const file of commandFiles) {
    const filePath = join(folderPath, file);
    try {
      // Convert Windows path to file:// URL
      const fileUrl = new URL(`file:///${filePath.replace(/\\/g, '/')}`).href;
      const command = await import(fileUrl);
      if ('data' in command.default && 'execute' in command.default) {
        commands.push(command.default.data.toJSON());
        console.log(`✅ Loaded command: ${command.default.data.name}`);
      }
    } catch (error) {
      console.error(`❌ Failed to load command from ${file}:`, error);
    }
  }
}

const rest = new REST().setToken(process.env.DISCORD_TOKEN!);

void (async () => {
  try {
    console.log(`Started refreshing ${commands.length} application (/) commands.`);

    if (process.env.DEV_GUILD_ID) {
      // Register to dev guild (faster for testing)
      const data = (await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID!, process.env.DEV_GUILD_ID), {
        body: commands,
      })) as any[];

      console.log(`✅ Successfully registered ${data.length} commands to dev guild.`);
    } else {
      // Register globally (takes up to 1 hour to propagate)
      const data = (await rest.put(Routes.applicationCommands(process.env.CLIENT_ID!), { body: commands })) as any[];

      console.log(`✅ Successfully registered ${data.length} commands globally.`);
    }
  } catch (error) {
    console.error('Error deploying commands:', error);
  }
})();
