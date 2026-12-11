// Everything the site says about you lives in this file.
// Change it, run `npm run build` in site/, and every page picks it up.

export const profile = {
  name: 'keepvaibin',
  handle: '@keepvaibin',

  // The big heading at the top of the Home page.
  greeting: "Hey, I'm keepvaibin!",

  // One line under the heading.
  tagline: 'I make graphics, rendering and modding tools.',

  // >>> EDIT ME: your bio. Each string is one paragraph on the Home page. <<<
  bio: [
    "I like taking old software apart and making it run properly on modern hardware, and most of what I make ends up being about graphics, rendering and the tools around them.",
    'Right now that means Nebula and LumaLink. Both are open source and free, and they always will be.',
  ],

  // Your picture in the top bar and on the Home page. Set to null to use the pixel person icon instead.
  avatar: '/assets/avatar.png',
};

export const site = {
  url: 'https://keepvaibin.com',
  description: "keepvaibin's corner of the internet. Nebula, LumaLink and whatever I'm working on next.",
};

export const links = {
  github: 'https://github.com/keepvaibin',
  discord: 'https://discord.gg/2fJEdhAw2f',
  kofi: 'https://ko-fi.com/keepvaibin',
  nebulaSite: 'https://nebula.keepvaibin.com/',
  nebulaRepo: 'https://github.com/keepvaibin/nebula',
  nebulaReleases: 'https://github.com/keepvaibin/nebula/releases/latest',
  lumalinkRepo: 'https://github.com/keepvaibin/lumalink',
  lumalinkReleases: 'https://github.com/keepvaibin/lumalink/releases/latest',
  moddingDocs: 'https://nebula.keepvaibin.com/modding/docs/',
};
