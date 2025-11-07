// noprefix/7el.js
const { PermissionsBitField } = require("discord.js");

module.exports = {
  name: "7el",
  aliases: ["open"],
  async execute(message, args, client, db) {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
      return message.reply("You don’t have permission to open the chat. 🚫");
    }

    const channel = message.channel;

    try {
      await channel.permissionOverwrites.edit(message.guild.roles.everyone, {
        SendMessages: true,
      });
      await message.reply("<:unlock:1435739524549574697> **The chat has been opened successfully!**");
    } catch (err) {
      console.error("Error opening channel:", err);
      message.reply("<:Wrong:1435712738687979530> Failed to open the chat, please check the bot’s permissions.");
    }
  },
};
