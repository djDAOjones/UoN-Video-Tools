/**
 * Every word the page shows, in Bahasa Malaysia (VNG-4), typed against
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

export const msMY: Messages = {
  meta: {
    locale: 'ms-MY',
  },
  app: {
    title: 'Grafik Nama Video',
    description:
      'Buat grafik nama untuk video anda, disimpan sebagai video lut sinar untuk Clipchamp atau sebagai gambar pegun, tanpa memuat naik apa-apa.',
    skipLink: 'Langkau ke kandungan utama',
  },
  language: {
    label: 'Bahasa halaman',
    switched: 'Bahasa halaman: {name}.',
    machine: {
      title: 'Terjemahan mesin',
      text: 'Halaman ini diterjemahkan daripada bahasa Inggeris oleh komputer, jadi beberapa perkataan mungkin tidak tepat.',
      link: 'Cadangkan perkataan yang lebih baik melalui e-mel ke {address}',
    },
  },
  lede: {
    promise:
      'Buat grafik nama untuk video anda: nama anda, dan sehingga tiga baris di bawahnya jika anda mahu, seperti jawatan anda. Simpan sebagai video lut sinar untuk diletakkan di atas rakaman anda dalam Clipchamp, atau sebagai gambar pegun.',
    privacy: 'Grafik ini dibuat pada peranti anda, dan apa-apa yang anda taip tidak dimuat naik.',
    empty: 'Pratonton ini belum boleh membuat grafik.',
  },
}
