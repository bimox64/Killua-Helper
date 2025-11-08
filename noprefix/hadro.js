// noprefix/hadro.js
const { EmbedBuilder, PermissionsBitField } = require("discord.js");

function sendTemp(message, desc, color = 0x2b2d31) {
  const embed = new EmbedBuilder()
    .setDescription(desc)
    .setColor(color)
    .setFooter({ text: "⏳ This message will auto-delete in 8s" })
    .setTimestamp();

  return message.channel
    .send({ embeds: [embed] })
    .then((msg) => setTimeout(() => msg.delete().catch(() => {}), 8000))
    .catch(() => {});
}

module.exports = {
  name: "hadro",
  aliases: [],
  description: "Server-unmute everyone in your current voice channel.",
  async execute(message) {
    if (!message.guild) return;

    const me = message.guild.members.me;
    const member = message.member;
    const vc = member?.voice?.channel;

    if (!vc) return sendTemp(message, "❌ **Join a voice channel first.**", 0xff4444);

    // Permissions: user and bot must have MuteMembers
    if (!member.permissions.has(PermissionsBitField.Flags.MuteMembers)) {
      return sendTemp(message, "⚠️ **You need the `Mute Members` permission.**", 0xffcc00);
    }
    if (!me?.permissions?.has(PermissionsBitField.Flags.MuteMembers)) {
      return sendTemp(message, "❌ **I need the `Mute Members` permission.**", 0xff4444);
    }

    const targets = [...vc.members.values()];
    if (targets.length === 0) return sendTemp(message, "ℹ️ **No members in this voice channel.**");

    let unmuted = 0, skipped = 0, failed = 0;

    for (const m of targets) {
      try {
        if (!m.voice.serverMute) { skipped++; continue; }
        await m.voice.setMute(false, `hadro by ${message.author.tag}`);
        unmuted++;
      } catch {
        failed++;
      }
      await new Promise(r => setTimeout(r, 150));
    }

    return sendTemp(
      message,
      `🔊 **Unmute All (hadro) Completed**\n` +
      `• Channel: <#${vc.id}>\n` +
      `• Unmuted: **${unmuted}**\n` +
      `• Already unmuted: **${skipped}**\n` +
      `• Failed: **${failed}**\n`,
      0x57f287
    );
  },
};
