// noprefix/skto.js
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
  name: "sktooo",
  aliases: [],
  description: "Server-mute everyone in your current voice channel.",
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

    let muted = 0, skipped = 0, failed = 0;

    for (const m of targets) {
      try {
        if (m.voice.serverMute) { skipped++; continue; }
        // try to mute; role hierarchy may block some
        await m.voice.setMute(true, `skto by ${message.author.tag}`);
        muted++;
      } catch {
        failed++;
      }
      // small delay to avoid rate limits
      await new Promise(r => setTimeout(r, 150));
    }

    return sendTemp(
      message,
      `🔇 **Mute All (skto) Completed**\n` +
      `• Channel: <#${vc.id}>\n` +
      `• Muted: **${muted}**\n` +
      `• Already muted: **${skipped}**\n` +
      `• Failed: **${failed}**\n`,
      0x5865f2
    );
  },
};
