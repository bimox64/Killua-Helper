// events/autoreply.js
const { Events } = require("discord.js");

// simple per-channel cooldown (2s) to avoid spam
const cooldown = new Map(); // key: channelId, value: timestamp

function matchMessage(content, trigger, matchType, caseSensitive) {
  if (!caseSensitive) {
    content = (content || "").toLowerCase();
    trigger = (trigger || "").toLowerCase();
  }
  if (matchType === "contains") return content.includes(trigger);
  if (matchType === "starts") return content.startsWith(trigger);
  // equals
  return content === trigger;
}

module.exports = {
  name: Events.MessageCreate,
  async execute(message, db) {
    try {
      if (!message.guild) return;
      if (message.author.bot) return;

      // small cooldown per channel
      const now = Date.now();
      const last = cooldown.get(message.channel.id) || 0;
      if (now - last < 2000) return; // 2 seconds
      cooldown.set(message.channel.id, now);

      // ensure table (first run on a fresh server)
      db.run(`CREATE TABLE IF NOT EXISTS auto_replies (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        trigger TEXT NOT NULL,
        response TEXT NOT NULL,
        match_type TEXT NOT NULL DEFAULT 'equals',
        case_sensitive INTEGER NOT NULL DEFAULT 0,
        enabled INTEGER NOT NULL DEFAULT 1
      )`);

      db.all(
        `SELECT trigger, response, match_type, case_sensitive
         FROM auto_replies
         WHERE guild_id = ? AND enabled = 1`,
        [message.guild.id],
        async (err, rows) => {
          if (err || !rows || rows.length === 0) return;

          const content = message.content || "";
          for (const r of rows) {
            if (matchMessage(content, r.trigger, r.match_type, !!r.case_sensitive)) {
              // reply (don’t @mention if you don’t want to)
              await message.channel.send(r.response);
              break; // stop at first hit
            }
          }
        }
      );
    } catch (e) {
      // silent
    }
  },
};
