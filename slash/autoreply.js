// slash/autoreply.js
const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
} = require('discord.js');

function ensureTable(db) {
  db.run(`CREATE TABLE IF NOT EXISTS auto_replies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    trigger TEXT NOT NULL,
    response TEXT NOT NULL,
    match_type TEXT NOT NULL DEFAULT 'equals', -- equals | contains | starts
    case_sensitive INTEGER NOT NULL DEFAULT 0,
    enabled INTEGER NOT NULL DEFAULT 1
  )`);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('autoreply')
    .setDescription('Manage automatic replies for this server')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    // /autoreply add
    .addSubcommand(sc =>
      sc
        .setName('add')
        .setDescription('Add a new automatic reply')
        .addStringOption(o =>
          o.setName('trigger')
            .setDescription('Text that triggers the reply')
            .setRequired(true))
        .addStringOption(o =>
          o.setName('response')
            .setDescription('What the bot replies with')
            .setRequired(true))
        .addStringOption(o =>
          o.setName('match')
            .setDescription('How to match the trigger')
            .addChoices(
              { name: 'equals (exact match)', value: 'equals' },
              { name: 'contains (substring)', value: 'contains' },
              { name: 'starts with', value: 'starts' },
            )
            .setRequired(false))
        .addBooleanOption(o =>
          o.setName('case_sensitive')
            .setDescription('Match case exactly (default: no)')
            .setRequired(false))
    )
    // /autoreply remove
    .addSubcommand(sc =>
      sc
        .setName('remove')
        .setDescription('Remove an automatic reply by its ID')
        .addIntegerOption(o =>
          o.setName('id')
            .setDescription('Entry ID from /autoreply list')
            .setRequired(true))
    )
    // /autoreply list
    .addSubcommand(sc =>
      sc
        .setName('list')
        .setDescription('List all automatic replies in this server')
    )
    // /autoreply toggle
    .addSubcommand(sc =>
      sc
        .setName('toggle')
        .setDescription('Turn all autoreplies ON or OFF')
        .addStringOption(o =>
          o.setName('state')
            .setDescription('Desired state')
            .addChoices(
              { name: 'ON', value: 'on' },
              { name: 'OFF', value: 'off' },
            )
            .setRequired(true))
    ),

  /**
   * NOTE: Your index calls execute(interaction, db, client)
   */
  async execute(interaction, db /*, client */) {
    if (!interaction.inGuild()) {
      return interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
    }

    ensureTable(db);

    const sub = interaction.options.getSubcommand();

    const send = (title, desc, color = 0x5865F2, ephemeral = true) =>
      interaction.reply({
        ephemeral,
        embeds: [new EmbedBuilder().setColor(color).setTitle(title).setDescription(desc).setTimestamp()],
      });

    if (sub === 'add') {
      const trigger = interaction.options.getString('trigger', true).trim();
      const response = interaction.options.getString('response', true);
      const match = interaction.options.getString('match') || 'equals';
      const caseSensitive = interaction.options.getBoolean('case_sensitive') ? 1 : 0;

      if (!trigger.length) {
        return send('Invalid Trigger', 'Trigger can’t be empty.', 0xED4245);
      }

      db.run(
        `INSERT INTO auto_replies (guild_id, trigger, response, match_type, case_sensitive, enabled)
         VALUES (?, ?, ?, ?, ?, 1)`,
        [interaction.guildId, trigger, response, match, caseSensitive],
        function (err) {
          if (err) {
            console.error(err);
            return send('Error', 'Failed to add autoreply.', 0xED4245);
          }
          return send(
            'Autoreply Added',
            [
              `**ID:** ${this.lastID}`,
              `**Trigger:** \`${trigger}\``,
              `**Response:** ${response}`,
              `**Match:** \`${match}\` | **Case:** \`${caseSensitive ? 'on' : 'off'}\``,
              `**Status:** ON`,
            ].join('\n'),
            0x57F287
          );
        }
      );
      return;
    }

    if (sub === 'remove') {
      const id = interaction.options.getInteger('id', true);
      db.run(
        `DELETE FROM auto_replies WHERE guild_id = ? AND id = ?`,
        [interaction.guildId, id],
        function (err) {
          if (err) {
            console.error(err);
            return send('Error', 'Failed to remove entry.', 0xED4245);
          }
          if (this.changes === 0) {
            return send('Not Found', `No entry with id \`${id}\`.`, 0xED4245);
          }
          return send('Removed', `Entry \`#${id}\` deleted.`, 0x57F287);
        }
      );
      return;
    }

    if (sub === 'list') {
      db.all(
        `SELECT id, trigger, response, match_type, case_sensitive, enabled
         FROM auto_replies
         WHERE guild_id = ?
         ORDER BY id ASC`,
        [interaction.guildId],
        (err, rows) => {
          if (err) {
            console.error(err);
            return send('Error', 'Failed to fetch list.', 0xED4245);
          }
          if (!rows || rows.length === 0) {
            return send('Autoreplies', '_No entries yet._', 0x5865F2);
          }

          // limit to 20 in the embed to avoid hitting limits
          const max = 20;
          const shown = rows.slice(0, max);
          const more = rows.length > max ? `\n\n…and **${rows.length - max}** more.` : '';

          const lines = shown.map(r =>
            `**#${r.id}** — **${r.enabled ? 'ON' : 'OFF'}**\n` +
            `• Trigger: \`${r.trigger}\`\n` +
            `• Match: \`${r.match_type}\` | Case: \`${r.case_sensitive ? 'on' : 'off'}\`\n` +
            `• Response: ${r.response}`
          ).join('\n\n');

          return send('Autoreplies', lines + more, 0x5865F2);
        }
      );
      return;
    }

    if (sub === 'toggle') {
      const state = interaction.options.getString('state', true);
      const enabled = state === 'on' ? 1 : 0;

      db.run(
        `UPDATE auto_replies SET enabled = ? WHERE guild_id = ?`,
        [enabled, interaction.guildId],
        function (err) {
          if (err) {
            console.error(err);
            return send('Error', 'Failed to toggle.', 0xED4245);
          }
          return send('Autoreply', `All entries are now **${enabled ? 'ON' : 'OFF'}**.`, 0x57F287);
        }
      );
      return;
    }

    return send('Unknown Subcommand', 'Try `/autoreply` again.', 0xED4245);
  },
};
