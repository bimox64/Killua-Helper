// utils/emoji.js
const { Collection } = require('discord.js');

const emojiMap = new Collection();

/**
 * حمّل الإيموجيز ديال السيرفر الأصلي للكاش
 */
async function loadHomeEmojis(client, homeGuildId) {
  const home = client.guilds.cache.get(homeGuildId);
  if (!home) {
    console.warn('[emoji] Home guild not in cache. Is the bot in that guild?');
    return;
  }
  await home.emojis.fetch().catch(() => null);

  emojiMap.clear();
  for (const [, em] of home.emojis.cache) {
    const formatted = em.animated ? `<a:${em.name}:${em.id}>` : `<:${em.name}:${em.id}>`;
    emojiMap.set(em.name, formatted);
  }
  console.log(`[emoji] Loaded ${emojiMap.size} emojis from home guild ${homeGuildId}`);
}

/**
 * رجّع الإيموجي بالفورمات الجاهز "<:name:id>" ولا "" إلا ما كانش.
 */
function e(name) {
  return emojiMap.get(name) || '';
}

/**
 * عوّض :name: فالنص بالإيموجي الحقيقي إلا كان محمل.
 * Example: "Hello :tick:" => "Hello <:tick:123...>"
 */
function replacePlaceholders(text) {
  return text.replace(/:([a-zA-Z0-9_]+):/g, (m, name) => emojiMap.get(name) || m);
}

module.exports = { loadHomeEmojis, e, replacePlaceholders };
