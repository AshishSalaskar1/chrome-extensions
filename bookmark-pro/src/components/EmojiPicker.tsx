import { useState } from 'react';

const CATEGORIES: { id: string; icon: string; label: string; emojis: string }[] = [
  { id: 'smileys', icon: '😀', label: 'Smileys', emojis: '😀 😃 😄 😁 😆 😅 😂 🤣 🙂 😉 😊 😇 🥰 😍 🤩 😘 😋 😜 🤪 🤓 😎 🥳 🤔 🤨 😐 😴 🤯 😱 😭 😡 🥶 🥵 🤗 🙄 😬 🤫 🫡 🤖 👻 💀 👽' },
  { id: 'people', icon: '👍', label: 'People', emojis: '👍 👎 👏 🙌 🤝 🙏 💪 👋 ✌️ 🤞 👌 🤟 👀 🧠 👤 👥 🧑‍💻 🧑‍🎨 🧑‍🔬 🧑‍🏫 🦸 🧙 🧑‍🚀 🧑‍🍳 ❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💔 💯 💢 💥 💫 💬' },
  { id: 'nature', icon: '🌿', label: 'Nature', emojis: '🐶 🐱 🦊 🐻 🐼 🐨 🦁 🐸 🐵 🐧 🦉 🦄 🐝 🦋 🐢 🐙 🐬 🐳 🦈 🌱 🌿 🍀 🌵 🌴 🌳 🍁 🌸 🌻 🌹 🌈 ☀️ 🌙 ⭐ ⚡ 🔥 💧 ❄️ 🌊 🌍 🏔️' },
  { id: 'food', icon: '🍕', label: 'Food', emojis: '🍎 🍊 🍋 🍌 🍉 🍇 🍓 🍒 🥑 🌽 🥕 🍞 🧀 🍳 🥓 🍔 🍟 🍕 🌮 🍣 🍜 🍝 🍰 🍩 🍪 🍫 🍿 ☕ 🍵 🍺 🍷 🥤 🧃' },
  { id: 'activity', icon: '⚽', label: 'Activity', emojis: '⚽ 🏀 🏈 ⚾ 🎾 🏐 🏓 🥊 🎯 🎮 🕹️ 🎲 🧩 🎨 🎭 🎬 🎤 🎧 🎸 🎹 🥁 🏆 🥇 🎖️ 🏃 🚴 🏊 🧘 🎪 🎉 🎁' },
  { id: 'travel', icon: '✈️', label: 'Travel', emojis: '🚗 🚕 🚌 🚲 🏍️ 🚆 ✈️ 🚀 🛸 🚢 ⛵ 🏠 🏢 🏫 🏥 🏦 🏰 🗼 🗽 ⛺ 🏝️ 🏖️ 🌋 🗺️ 🧭 📍 🌃 🌅' },
  { id: 'objects', icon: '💡', label: 'Objects', emojis: '📚 📖 📝 ✏️ 📌 📎 📁 📂 🗂️ 🗃️ 📦 📰 📊 📈 📉 💻 🖥️ ⌨️ 🖱️ 📱 ☎️ 📷 🎥 📺 🔋 💡 🔦 🔧 🔨 ⚙️ 🔩 🧰 🔬 🔭 💊 🔑 🔒 🔓 🛒 💰 💳 🛠️ 🧪 🧬 📡 🔔 ⏰ ⌛ 🕐' },
  { id: 'symbols', icon: '🔖', label: 'Symbols', emojis: '🔖 🏷️ ✅ ❌ ❗ ❓ ⚠️ 🚫 ✔️ ➕ ➖ ➡️ ⬆️ 🔄 🔁 ♻️ 🔗 🔍 🔎 💎 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🟥 🟧 🟨 🟩 🟦 🟪 🏁 🚩 ✨ 🎵 ♾️ ©️ 🆕 🆒 🔝' },
];

export function EmojiPicker({ current, onPick, onClear }: { current?: string; onPick: (e: string) => void; onClear: () => void }) {
  const [cat, setCat] = useState(CATEGORIES[0].id);
  const active = CATEGORIES.find((c) => c.id === cat)!;
  return (
    <div>
      <div className="mb-1 flex gap-0.5 border-b border-line pb-1" role="tablist">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={c.id === cat}
            aria-label={c.label}
            title={c.label}
            onClick={() => setCat(c.id)}
            className={`flex h-7 flex-1 items-center justify-center rounded-md text-sm transition-colors hover:bg-sunken ${c.id === cat ? 'bg-brand-soft' : 'opacity-70'}`}
          >{c.icon}</button>
        ))}
      </div>
      <div className="grid h-36 grid-cols-8 content-start gap-0.5 overflow-y-auto">
        {active.emojis.split(' ').map((e) => (
          <button
            key={e}
            aria-label={`Use ${e}`}
            onClick={() => onPick(e)}
            className={`flex h-8 items-center justify-center rounded-md text-lg transition-transform hover:scale-110 hover:bg-sunken ${current === e ? 'bg-brand-soft' : ''}`}
          >{e}</button>
        ))}
      </div>
      <input
        placeholder="Or paste any emoji, then Enter"
        aria-label="Custom emoji"
        className="mt-2 h-8 w-full rounded-lg border border-line bg-sunken px-2.5 text-sm outline-none focus:border-brand"
        onKeyDown={(ev) => {
          if (ev.key !== 'Enter') return;
          const first = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(ev.currentTarget.value.trim())][0]?.segment;
          if (first) onPick(first);
        }}
      />
      {current && <button className="mt-1.5 text-xs text-muted hover:text-ink" onClick={onClear}>Use folder icon</button>}
    </div>
  );
}
