// ===== НАСТРОЙКИ ИГРЫ — редактируй только то, что внутри кавычек =====
var CONFIG = {
  // Название игры. Можно одной строкой ("Моя история") или по языкам, как здесь.
  title: { ru: "РЕЗОНАНС", en: "RESONANCE" },

  // Короткое имя ЛАТИНИЦЕЙ без пробелов (нужно, чтобы сохранения не путались). Потом не меняй!
  gameId: "resonance",

  // true: на экране только текущий фрагмент; false: текст копится на странице
  clearOnChoice: true,

  // Языки. file — файл истории, экспортированный из Inky для этого языка.
  // Игрок видит язык своего браузера, если он есть в списке; иначе — ПЕРВЫЙ язык из списка.
  // Для одного языка оставь одну строку.
  languages: [
    { id: "en", name: "English", file: "story_en.js" },
    { id: "ru", name: "Русский", file: "story_ru.js" }
  ],

  // Все концовки. id — как в метке Ink (# ending: id). image — картинка (необязательно).
  endings: [
    { id: "stats", image: "images/stats.png",
      title: { ru: "Любознательность",    en: "Curiosity" },
      text:  { ru: "Вы проверили свои статы после прохождения. Ура, вы знаете о своём герое немного больше!.", en: "You checked your stats after completing the run. Hooray, now you know a little bit more about your hero!" } },
    { id: "no_stats", image: "images/no_stats.png",
      title: { ru: "И чёрт с ним", en: "And to hell with it" },
      text:  { ru: "Смотреть статы вы не стали, ваши пальчики устали.", en: "You didn’t bother to check the stats — your fingers got tired." } },
    { id: "dark", image: "images/dark.svg",
      title: { ru: "Тьма",   en: "Darkness" },
      text:  { ru: "Тёмная дверь закрылась.", en: "The dark door closed." } }
  ]
};
