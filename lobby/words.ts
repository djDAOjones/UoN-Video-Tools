// The lobbies' words (UVT-11), in English, 中文 and Bahasa Malaysia, as the
// approved mock-up has them (project/mockups/), the Finisher's own words where
// it has them. The Chinese and Malay are machine drafts, marked so on the
// page, until the colleagues of UVT-5 check them. Each language's words come
// in three parts: those every lobby shares and those each lobby alone shows,
// so the student lobby carries none of the staff lobby's (rules, Always).
import { EDITION_TOOLS, type Edition, type ToolId } from './tools'

/** The page languages, in the switch's order. */
export type LanguageTag = 'en-GB' | 'zh-Hans' | 'ms-MY'

/** The languages the switch offers, in its order. */
export const LANGUAGES: readonly LanguageTag[] = ['en-GB', 'zh-Hans', 'ms-MY']

/** Each language's name in itself, as the switch shows it. */
export const LANGUAGE_NAMES: Readonly<Record<LanguageTag, string>> = {
  'en-GB': 'English',
  'zh-Hans': '中文',
  'ms-MY': 'Bahasa Malaysia',
}

/** The languages a computer translated, each marked so on the page, as the Finisher marks its own. */
export const MACHINE_TRANSLATED: readonly LanguageTag[] = ['zh-Hans', 'ms-MY']

/** A tool's name and line. A name kept in English in every language says so. */
export interface ToolWords {
  readonly name: string
  readonly text: string
  readonly nameLang?: LanguageTag
}

/** The words every lobby shows. */
export interface CommonWords {
  readonly skip: string
  readonly language: string
  /** Said when the page language changes, in the new language. */
  readonly switched: string
  readonly machineTitle: string
  readonly machineText: string
  /** The link to email better wording; `{address}` is the address. */
  readonly machineLink: string
  readonly soon: string
  readonly statementSummary: string
  /** The accessibility statement, a paragraph each. */
  readonly statement: readonly string[]
  readonly helpHeading: string
  readonly helpQuestion: string
  readonly tools: Readonly<Record<'routePlotter' | 'nameGraphics', ToolWords>>
}

/** The words the staff lobby alone shows. */
export interface StaffWords {
  readonly title: string
  readonly lede: string
  readonly help: string
  readonly staffOnly: string
  readonly everyone: string
  readonly shareHeading: string
  readonly shareText: string
  readonly copy: string
  readonly copied: string
  readonly copyFailed: string
  readonly tools: Readonly<Record<'finisherStaff' | 'finisherStudent', ToolWords>>
}

/** The words the student lobby alone shows. */
export interface StudentWords {
  readonly title: string
  readonly lede: string
  readonly help: string
  readonly tools: Readonly<Record<'finisherStudent', ToolWords>>
}

/** One language's words. */
export interface LanguageWords {
  readonly common: CommonWords
  readonly staff: StaffWords
  readonly student: StudentWords
}

const ROUTE_PLOTTER = 'Route Plotter'

/** Every language's words. */
export const WORDS: Readonly<Record<LanguageTag, LanguageWords>> = {
  'en-GB': {
    common: {
      skip: 'Skip to main content',
      language: 'Page language',
      switched: 'Page language: English.',
      machineTitle: 'Machine translation',
      machineText: 'A computer translated this page from English, so some words may be wrong.',
      machineLink: 'Email better wording to {address}',
      soon: 'Coming soon',
      statementSummary: 'Accessibility statement',
      statement: [
        'This statement covers this page alone, not the tools it lists.',
        'We want everyone to be able to use this page, and we aim for it to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AAA.',
        'Before this page is published, automated checks test it against those guidelines: its contrast, its use by keyboard alone, where focus goes and how it shows, its text when enlarged or spaced out, and its layout on a narrow screen. No one has yet tested it with a screen reader.',
        'If something on this page does not work for you, tell us through the help link below.',
        'This statement was last updated on 4 December 2026.',
      ],
      helpHeading: 'Help and feedback',
      helpQuestion: 'Need help with a tool?',
      tools: {
        routePlotter: {
          name: ROUTE_PLOTTER,
          nameLang: 'en-GB',
          text: 'Draw a route over a map or picture and save it as a video.',
        },
        nameGraphics: {
          name: 'UoN Name Graphics Generator',
          text: 'Make a name caption, a lower third, to lay over your video. Nothing you type leaves your computer.',
        },
      },
    },
    staff: {
      title: 'UoN Staff Video Tools',
      lede: 'Tools for making University of Nottingham videos, each one in your browser. Choose a tool to open it here.',
      help: 'Staff: ask in the Creators team on Teams (new tab)',
      staffOnly: 'Staff only',
      everyone: 'Everyone',
      shareHeading: 'Sharing with students',
      shareText:
        'Students have their own lobby, which lists only the tools marked Everyone. Send them this address:',
      copy: 'Copy address',
      copied: 'Address copied.',
      copyFailed: 'The address could not be copied. Select it and copy it yourself.',
      tools: {
        finisherStaff: {
          name: 'UoN Staff Video Finisher',
          text: "Add the University's approved branding to a video, level its audio, and save it the right size for where it's going. Nothing is uploaded.",
        },
        finisherStudent: {
          name: 'UoN Student Video Finisher',
          text: "The students' version, for videos that students make. Use it when you make a video with students.",
        },
      },
    },
    student: {
      title: 'UoN Student Video Tools',
      lede: 'Tools for making videos for your studies, each one in your browser. Choose a tool to open it here.',
      help: 'Students: get help through Self Service (new tab)',
      tools: {
        finisherStudent: {
          name: 'UoN Student Video Finisher',
          text: "Add the University's approved branding to your video, level its audio, and save it the right size for where it's going. Nothing is uploaded.",
        },
      },
    },
  },
  'zh-Hans': {
    common: {
      skip: '跳至内容',
      language: '页面语言',
      switched: '页面语言：中文。',
      machineTitle: '机器翻译',
      machineText: '本页面由机器从英文翻译而来，部分措辞可能有误。',
      machineLink: '发送电子邮件至 {address}，提出更好的措辞',
      soon: '即将推出',
      statementSummary: '无障碍声明',
      statement: [
        '本声明仅适用于本页面，不适用于页面中列出的工具。',
        '我们希望每个人都能使用本页面，并力求使其符合《Web 内容无障碍指南》（WCAG）2.2 的 AAA 级标准。',
        '本页面发布前，会经过自动检查，按照这些指南对其进行测试：对比度、仅用键盘的操作、焦点的位置和显示方式、放大或加大间距后的文字，以及在窄屏幕上的布局。目前尚未有人使用屏幕阅读器对其进行测试。',
        '如果本页面上的某些内容对您不适用，请通过下方的帮助链接告诉我们。',
        '本声明最后更新于 2026年12月4日。',
      ],
      helpHeading: '帮助和反馈',
      helpQuestion: '需要工具使用方面的帮助？',
      tools: {
        routePlotter: {
          name: ROUTE_PLOTTER,
          nameLang: 'en-GB',
          text: '在地图或图片上绘制路线，并保存为视频。',
        },
        nameGraphics: {
          name: 'UoN 姓名字幕生成器',
          text: '制作姓名字幕（下三分之一字幕），叠加在您的视频上。您输入的内容不会离开您的电脑。',
        },
      },
    },
    staff: {
      title: 'UoN 教职员工视频工具',
      lede: '用于制作诺丁汉大学视频的工具，均在您的浏览器中运行。选择一个工具即可在此打开。',
      help: '教职员工：在 Teams 上的创作团队中提问（在新标签页中打开）',
      staffOnly: '仅限教职员工',
      everyone: '所有人',
      shareHeading: '与学生分享',
      shareText: '学生有自己的工具页面，只列出标记为“所有人”的工具。请将此地址发送给他们：',
      copy: '复制地址',
      copied: '地址已复制。',
      copyFailed: '无法复制地址。请选中地址后自行复制。',
      tools: {
        finisherStaff: {
          name: 'UoN 教职员工视频成片工具',
          text: '为视频添加大学批准的品牌标识，调整音频电平，并按用途保存为合适的大小。不会上传任何内容。',
        },
        finisherStudent: {
          name: 'UoN 学生视频成片工具',
          text: '学生版本，用于学生制作的视频。与学生一起制作视频时请使用它。',
        },
      },
    },
    student: {
      title: 'UoN 学生视频工具',
      lede: '用于为学习制作视频的工具，均在您的浏览器中运行。选择一个工具即可在此打开。',
      help: '学生：通过 Self Service 获取帮助（在新标签页中打开）',
      tools: {
        finisherStudent: {
          name: 'UoN 学生视频成片工具',
          text: '为您的视频添加大学批准的品牌标识，调整音频电平，并按用途保存为合适的大小。不会上传任何内容。',
        },
      },
    },
  },
  'ms-MY': {
    common: {
      skip: 'Langkau ke kandungan utama',
      language: 'Bahasa halaman',
      switched: 'Bahasa halaman: Bahasa Malaysia.',
      machineTitle: 'Terjemahan mesin',
      machineText:
        'Halaman ini diterjemahkan daripada bahasa Inggeris oleh komputer, jadi beberapa perkataan mungkin tidak tepat.',
      machineLink: 'Cadangkan perkataan yang lebih baik melalui e-mel ke {address}',
      soon: 'Akan datang',
      statementSummary: 'Kenyataan kebolehcapaian',
      statement: [
        'Kenyataan ini meliputi halaman ini sahaja, bukan alat yang disenaraikannya.',
        'Kami mahu semua orang dapat menggunakan halaman ini, dan kami menyasarkan agar ia memenuhi Garis Panduan Kebolehcapaian Kandungan Web (WCAG) 2.2 pada tahap AAA.',
        'Sebelum halaman ini diterbitkan, semakan automatik mengujinya berdasarkan garis panduan tersebut: kontrasnya, penggunaannya dengan papan kekunci sahaja, ke mana fokus bergerak dan cara ia ditunjukkan, teksnya apabila dibesarkan atau dijarakkan, dan susun aturnya pada skrin yang sempit. Belum ada sesiapa yang mengujinya dengan pembaca skrin.',
        'Jika sesuatu di halaman ini tidak berfungsi untuk anda, beritahu kami melalui pautan bantuan di bawah.',
        'Kenyataan ini kali terakhir dikemas kini pada 4 Disember 2026.',
      ],
      helpHeading: 'Bantuan dan maklum balas',
      helpQuestion: 'Perlukan bantuan dengan alat?',
      tools: {
        routePlotter: {
          name: ROUTE_PLOTTER,
          nameLang: 'en-GB',
          text: 'Lukis laluan di atas peta atau gambar dan simpan sebagai video.',
        },
        nameGraphics: {
          name: 'Penjana Grafik Nama UoN',
          text: 'Buat kapsyen nama, iaitu grafik sepertiga bawah, untuk diletakkan di atas video anda. Apa-apa yang anda taip tidak meninggalkan komputer anda.',
        },
      },
    },
    staff: {
      title: 'Alat Video Kakitangan UoN',
      lede: 'Alat untuk membuat video Universiti Nottingham, setiap satunya berjalan dalam pelayar anda. Pilih alat untuk membukanya di sini.',
      help: 'Kakitangan: tanya dalam pasukan pencipta di Teams (dibuka dalam tab baharu)',
      staffOnly: 'Kakitangan sahaja',
      everyone: 'Semua orang',
      shareHeading: 'Berkongsi dengan pelajar',
      shareText:
        'Pelajar mempunyai lobi mereka sendiri, yang hanya menyenaraikan alat bertanda Semua orang. Hantar alamat ini kepada mereka:',
      copy: 'Salin alamat',
      copied: 'Alamat telah disalin.',
      copyFailed: 'Alamat tidak dapat disalin. Pilih alamat itu dan salin sendiri.',
      tools: {
        finisherStaff: {
          name: 'Penyiap Video Kakitangan UoN',
          text: 'Tambahkan penjenamaan Universiti yang diluluskan pada video, seimbangkan audionya dan simpan dalam saiz yang sesuai untuk tujuannya. Tiada apa-apa dimuat naik.',
        },
        finisherStudent: {
          name: 'Penyiap Video Pelajar UoN',
          text: 'Versi pelajar, untuk video yang dibuat oleh pelajar. Gunakannya apabila anda membuat video bersama pelajar.',
        },
      },
    },
    student: {
      title: 'Alat Video Pelajar UoN',
      lede: 'Alat untuk membuat video bagi pengajian anda, setiap satunya berjalan dalam pelayar anda. Pilih alat untuk membukanya di sini.',
      help: 'Pelajar: dapatkan bantuan melalui Self Service (dibuka dalam tab baharu)',
      tools: {
        finisherStudent: {
          name: 'Penyiap Video Pelajar UoN',
          text: 'Tambahkan penjenamaan Universiti yang diluluskan pada video anda, seimbangkan audionya dan simpan dalam saiz yang sesuai untuk tujuannya. Tiada apa-apa dimuat naik.',
        },
      },
    },
  },
}

/**
 * A tool's words in one lobby: the lobby's own where it has them (the
 * Finisher's two editions are described differently to staff and to
 * students), else those every lobby shares.
 *
 * @throws {Error} when neither has words for the tool
 */
export function toolWords(words: LanguageWords, edition: Edition, id: ToolId): ToolWords {
  const own: Partial<Record<ToolId, ToolWords>> =
    edition === 'staff' ? words.staff.tools : words.student.tools
  const shared: Partial<Record<ToolId, ToolWords>> = words.common.tools
  const found = own[id] ?? shared[id]
  if (!found) throw new Error(`no words for ${id} on the ${edition} lobby`)
  return found
}

/**
 * One language's words for one lobby, flat, each under the `data-text` key of
 * the element that shows it, with `title` for the document's title and the
 * statuses `switched`, `copied` and `copyFailed`: what the page renders in
 * English and what its script holds for every language. Only the words every
 * lobby shares and the lobby's own are in it, so the student lobby's carry
 * nothing of the staff side (rules, Always).
 *
 * @param tag the language
 * @param edition the lobby
 * @param feedbackAddress where better wording goes, put into its link's words
 * @returns the words, by key
 */
export function pageWords(tag: LanguageTag, edition: Edition, feedbackAddress: string): Readonly<Record<string, string>> {
  const words = WORDS[tag]
  const { common } = words
  const own = edition === 'staff' ? words.staff : words.student
  const table: Record<string, string> = {
    skip: common.skip,
    language: common.language,
    switched: common.switched,
    machineTitle: common.machineTitle,
    machineText: common.machineText,
    machineLink: common.machineLink.replace('{address}', feedbackAddress),
    soon: common.soon,
    statementSummary: common.statementSummary,
    helpHeading: common.helpHeading,
    helpQuestion: common.helpQuestion,
    title: own.title,
    lede: own.lede,
    help: own.help,
  }
  common.statement.forEach((paragraph, index) => {
    table[`statement.${index}`] = paragraph
  })
  for (const id of EDITION_TOOLS[edition]) {
    const tool = toolWords(words, edition, id)
    table[`tool.${id}.name`] = tool.name
    table[`tool.${id}.text`] = tool.text
  }
  if (edition === 'staff') {
    const { staff } = words
    table.staffOnly = staff.staffOnly
    table.everyone = staff.everyone
    table.shareHeading = staff.shareHeading
    table.shareText = staff.shareText
    table.copy = staff.copy
    table.copied = staff.copied
    table.copyFailed = staff.copyFailed
  }
  return table
}
