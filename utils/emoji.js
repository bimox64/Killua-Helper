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

emojiMap.set('killua', '<:support:1439337826838646924>');
emojiMap.set('mod', '<:leader:1439336337311404184>');
emojiMap.set('setup', '<:settings:1439336348581363874>');
emojiMap.set('auto', '<:robotic:1439336345028923667>');
emojiMap.set('verify', '<:verify:1439336357452316845>');
emojiMap.set('security', '<:shield:1439336351987142907>');
emojiMap.set('utility', '<:wrench:1439336364297556079>');
emojiMap.set('fun', '<:confetti:1439336330298523961>');
emojiMap.set('voice', '<:voiceassistant:1439336361038450939>');
emojiMap.set('noprefix', '<:utilities:1439336354818429081>');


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
