// utils/emoji.js
const { Collection } = require('discord.js');

const emojiMap = new Collection();

/**
 * ------------------------------------
 * 1) STATIC CUSTOM EMOJIS (إيموجيات ثابتين ديال البوت)
 *    بدّل ID_HNA بالـ ID ديال الإيموجي من ديسكورد
 * ------------------------------------
 *
 * باش تجيب الفورمات:
 * - سيفط الإيموجي فشي شات
 * - دير عليه Right Click → Copy Text
 * - غادي يبان بحال هكا: <:killua1:123456789012345678>
 * - نسخو كامل وحطّو فالبلاصة ديال ID_HNA
 */

emojiMap.set('killua', '<:killua1:ID_HNA>');
emojiMap.set('mod', '<:Developer_HAX_5555ff:1405621873991094385>');
emojiMap.set('setup', '<:setup_icon:ID_HNA>');
emojiMap.set('auto', '<:auto_icon:ID_HNA>');
emojiMap.set('verify', '<:verify_icon:ID_HNA>');
emojiMap.set('security', '<:security_icon:ID_HNA>');
emojiMap.set('utility', '<:utility_icon:ID_HNA>');
emojiMap.set('fun', '<:fun_icon:ID_HNA>');
emojiMap.set('voice', '<:voice_icon:ID_HNA>');
emojiMap.set('noprefix', '<:flash_icon:ID_HNA>');


/**
 * 2) Load emojis from the home guild into cache
 *    (هنا غير كنزيدو emojis ديال السيرفر فوق static, ماكنمسحوش والو)
 */
async function loadHomeEmojis(client, homeGuildId) {
  const home = client.guilds.cache.get(homeGuildId);
  if (!home) {
    console.warn('[emoji] Home guild not found in cache. Is the bot inside that guild?');
    return;
  }

  await home.emojis.fetch().catch(() => null);

  // مابقيناش كنستعمل emojiMap.clear() باش مايمسحش static لّي فوق 👇
  let added = 0;

  for (const [, em] of home.emojis.cache) {
    const formatted = em.animated
      ? `<a:${em.name}:${em.id}>`
      : `<:${em.name}:${em.id}>`;

    // هنا key هو الاسم ديال الإيموجي فالسيرفر (em.name)
    emojiMap.set(em.name, formatted);
    added++;
  }

  console.log(`[emoji] Loaded ${added} emojis from home guild ${homeGuildId}. Total keys: ${emojiMap.size}`);
}

/**
 * 3) Return emoji by name → "<:name:id>" or "" if not found
 */
function e(name) {
  return emojiMap.get(name) || '';
}

/**
 * 4) Replace :name: inside strings by actual emoji
 *    Example: "Hello :fire:" → "Hello <:fire:12345>"
 */
function replacePlaceholders(text) {
  return text.replace(/:([a-zA-Z0-9_]+):/g, (match, emojiName) => {
    return emojiMap.get(emojiName) || match;
  });
}

module.exports = {
  loadHomeEmojis,
  e,
  replacePlaceholders,
};
