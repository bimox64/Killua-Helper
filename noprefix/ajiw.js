// noprefix/ajiw.js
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
  name: "ajiw",
  aliases: [],
  description: "Move everyone from a voice channel to your current one. Usage: ajiw <#channel|channelId>",
  async execute(message, args, client) {
    if (!message.guild) return;

    const dest = message.member?.voice?.channel;
    if (!dest) return sendTemp(message, "❌ **Join a voice channel first.**", 0xff4444);

    const me = message.guild.members.me;
    if (
      !me?.permissions?.has(PermissionsBitField.Flags.MoveMembers) ||
      !me?.permissions?.has(PermissionsBitField.Flags.Connect) ||
      !me?.permissions?.has(PermissionsBitField.Flags.Speak)
    ) {
      return sendTemp(
        message,
        "❌ **I need `Move Members`, `Connect`, and `Speak` permissions.**",
        0xff4444
      );
    }

    if (!message.member.permissions.has(PermissionsBitField.Flags.MoveMembers))
      return sendTemp(message, "⚠️ **You need the `Move Members` permission.**", 0xffcc00);

    const chMention = message.mentions.channels.first();
    let src =
      chMention && chMention.isVoiceBased() ? chMention : null;

    if (!src && args[0] && /^\d{17,19}$/.test(args[0])) {
      src = await message.guild.channels.fetch(args[0]).catch(() => null);
      if (src && !src.isVoiceBased()) src = null;
    }

    if (!src)
      return sendTemp(
        message,
        "❌ **Provide a valid voice channel (mention or ID).** Example: `ajiw #General`",
        0xff4444
      );

    if (src.id === dest.id)
      return sendTemp(message, "⚠️ **Source and destination are the same channel.**", 0xffcc00);

    const members = [...src.members.values()];
    if (members.length === 0)
      return sendTemp(message, "❌ **No members in that voice channel.**", 0xff4444);

    let moved = 0,
      failed = 0;
    for (const m of members) {
      try {
        await m.voice.setChannel(dest, `ajiw by ${message.author.tag}`);
        moved++;
      } catch (_) {
        failed++;
      }
      await new Promise((r) => setTimeout(r, 200));
    }

    return sendTemp(
      message,
      `✅ **Move-all finished!**\n→ **${moved} moved**, **${failed} failed** to <#${dest.id}>.`,
      0x57f287
    );
  },
};
