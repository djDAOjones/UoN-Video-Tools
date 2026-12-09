/**
 * Every word the page shows, in Simplified Chinese (VNG-4), typed against
 * English's table (`Messages`).
 *
 * Unreviewed: machine translation, marked so on the page (the note under
 * `language.machine`), until a native-speaking colleague checks it (the
 * parent's UVT-5). The skip link, the switcher's label and status and the
 * note are the Finisher's and the lobbies' own drafts of the same English,
 * taken as they stand; the title, the description and the three paragraphs
 * are new drafts. The translation register takes this table in as machine
 * drafts (VNG-12); after that, a change comes from the register.
 */

import type { Messages } from './index'

export const zhHans: Messages = {
  meta: {
    locale: 'zh-Hans',
  },
  app: {
    title: '视频姓名字幕',
    description:
      '为您的视频制作姓名字幕，保存为可在 Clipchamp 中使用的透明视频或静态图片，无需上传任何内容。',
    skipLink: '跳至内容',
  },
  language: {
    label: '页面语言',
    switched: '页面语言：{name}。',
    machine: {
      title: '机器翻译',
      text: '本页面由机器从英文翻译而来，部分措辞可能有误。',
      link: '发送电子邮件至 {address}，提出更好的措辞',
    },
  },
  lede: {
    promise:
      '为您的视频制作姓名字幕：您的姓名，以及（如需要）姓名下方最多三行文字，例如您的职务。可将其保存为透明视频，在 Clipchamp 中叠加在您的视频画面上，也可保存为静态图片。',
    privacy: '字幕在您的设备上制作，您输入的任何内容都不会上传。',
    empty: '此预览版暂时还不能制作字幕。',
  },
}
