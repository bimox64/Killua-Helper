const { Events } = require('discord.js');

module.exports = {
  name: Events.GuildBanRemove,
  /**
   * @param {import('discord.js').GuildBan} ban
   * @param {import('discord.js').Client} client
   * @param {import('sqlite3').Database} db
   */
  async execute(ban, client, db) {
    const guild = ban.guild;
    const user = ban.user;

    // كنقلبو واش راه فـ perma_bans
    db.get(
      'SELECT * FROM perma_bans WHERE guild_id = ? AND user_id = ?',
      [guild.id, user.id],
      async (err, row) => {
        if (err) {
          console.error('[PERMA_BAN] DB error on GuildBanRemove:', err);
          return;
        }

        if (!row) return; // ماشي ف اللائحة → ما نديرو والو

        try {
          await guild.members.ban(user.id, {
            reason: `Auto re-ban (perma_bans) | original: ${row.reason || 'no reason'}`
          });

          console.log(
            `[PERMA_BAN] Re-banned ${user.tag} (${user.id}) in guild ${guild.id} (unban detected)`
          );
        } catch (e) {
          console.error('[PERMA_BAN] Failed to auto re-ban:', e);
        }
      }
    );
  },
};
