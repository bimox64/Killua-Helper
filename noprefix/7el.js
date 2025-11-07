// noprefix/7el.js
const { PermissionsBitField } = require("discord.js");

module.exports = {
  name: "7el",
  aliases: ["open"],
  async execute(message, args, client, db) {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
      return message.reply("🚫 ماعندكش صلاحية تحل الشات.");
    }

    const channel = message.channel;

    try {
      await channel.permissionOverwrites.edit(message.guild.roles.everyone, {
        SendMessages: true,
      });
      await message.reply("✅ **الشات تحل بنجاح!**");
    } catch (err) {
      console.error("Error opening channel:", err);
      message.reply("❌ ماقدرتش نحل الشات، راجع الصلاحيات ديال البوت.");
    }
  },
};
