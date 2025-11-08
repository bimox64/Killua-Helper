// noprefix/tb3oni.js
const { EmbedBuilder, PermissionsBitField, ChannelType } = require("discord.js");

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

async function resolveVoiceChannel(message, arg) {
  // Try mention first
  const mentioned = message.mentions.channels.first();
  if (mentioned && mentioned.type === ChannelType.GuildVoice) return mentioned;

  // Try raw ID
  if (arg && /^\d{17,19}$/.test(arg)) {
    try {
      const ch = await message.guild.channels.fetch(arg);
      if (ch?.type === ChannelType.GuildVoice) return ch;
    } catch (_) {}
  }
  return null;
}

module.exports = {
  name: "tb3oni",
  aliases: [],
  description: "Move everyone from your current voice channel to the specified target voice channel.",
  async execute(message, args) {
    if (!message.guild) return;

    const me = message.guild.members.me;
    const author = message.member;
    const fromVC = author?.voice?.channel;

    if (!fromVC) {
      return sendTemp(message, "❌ **Join a voice channel first.**", 0xff4444);
    }

    // Need a target channel (mention or ID)
    const targetArg = args[0] || (message.mentions.channels.first() ? message.mentions.channels.first().id : null);
    const toVC = await resolveVoiceChannel(message, targetArg);

    if (!toVC) {
      return sendTemp(
        message,
        "⚠️ **Provide a target voice channel** (mention or ID), e.g. `tb3oni #General` or `tb3oni 123456789012345678`.",
        0xffcc00
      );
    }

    if (toVC.id === fromVC.id) {
      return sendTemp(message, "ℹ️ **You are already in that voice channel.**");
    }

    // Permission checks: user + bot must be able to Move Members; bot must Connect to target
    if (!author.permissions.has(PermissionsBitField.Flags.MoveMembers)) {
      return sendTemp(message, "⚠️ **You need the `Move Members` permission.**", 0xffcc00);
    }
    if (!me?.permissions?.has(PermissionsBitField.Flags.MoveMembers)) {
      return sendTemp(message, "❌ **I need the `Move Members` permission.**", 0xff4444);
    }
    if (!me.permissionsIn(toVC).has(PermissionsBitField.Flags.Connect)) {
      return sendTemp(message, "❌ **I need `Connect` permission in the target channel.**", 0xff4444);
    }
    if (!me.permissionsIn(toVC).has(PermissionsBitField.Flags.ViewChannel)) {
      return sendTemp(message, "❌ **I need `View Channel` in the target channel.**", 0xff4444);
    }

    // Move all members currently in the source VC
    const members = [...fromVC.members.values()];
    if (members.length === 0) {
      return sendTemp(message, "ℹ️ **No members to move in your voice channel.**");
    }

    let moved = 0, failed = 0, skipped = 0;

    for (const m of members) {
      try {
        // Skip if already in target (rare but safe)
        if (m.voice?.channelId === toVC.id) { skipped++; continue; }

        // Check if manageable by hierarchy
        if (!m.manageable && m.id !== author.id) { failed++; continue; }

        await m.voice.setChannel(toVC, `tb3oni by ${author.user.tag}`);
        moved++;
      } catch {
        failed++;
      }

      // Small delay to reduce rate-limit risk
      await new Promise((r) => setTimeout(r, 150));
    }

    return sendTemp(
      message,
      `🚚 **Move All (tb3oni) Completed**\n` +
      `• From: <#${fromVC.id}>\n` +
      `• To:   <#${toVC.id}>\n` +
      `• Moved: **${moved}**\n` +
      `• Skipped: **${skipped}**\n` +
      `• Failed: **${failed}**`,
      0x00b0f4
    );
  },
};
