// noprefix/sed.js
const { PermissionsBitField } = require("discord.js");

module.exports = {
  name: "sed",
  aliases: ["close"],
  async execute(message, args, client, db) {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
      return message.reply("🚫 You don’t have permission to close the chat.");
    }

    const channel = message.channel;

    try {
      await channel.permissionOverwrites.edit(message.guild.roles.everyone, {
        SendMessages: false,
      });
      await message.reply("<:locked:1435739418446004265> **The chat has been closed successfully!**");
    } catch (err) {
      console.error("Error closing channel:", err);
      message.reply("<:Wrong:1435712738687979530> Failed to close the chat, please check the bot’s permissions.");
    }
  },
};
