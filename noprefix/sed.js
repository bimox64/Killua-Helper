// noprefix/sed.js
const { PermissionsBitField } = require("discord.js");

module.exports = {
  name: "sed",
  aliases: ["close"],
  async execute(message, args, client, db) {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
      return message.reply("🚫 ماعندكش صلاحية تسد الشات.");
    }

    const channel = message.channel;

    try {
      await channel.permissionOverwrites.edit(message.guild.roles.everyone, {
        SendMessages: false,
      });
      await message.reply("🔒 **الشات تسد بنجاح!**");
    } catch (err) {
      console.error("Error closing channel:", err);
      message.reply("❌ ماقدرتش نسد الشات، راجع الصلاحيات ديال البوت.");
    }
  },
};
