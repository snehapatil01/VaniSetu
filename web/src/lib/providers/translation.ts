import { db } from '../db'
import { detectLang, displayText, normHi } from '../lang'
import { isOnline } from '../store'
import type { GlossaryEntry, LangCode, LessonContext, TribalLang, Translation } from '../types'
import { API_URL, type TranslationProvider } from './types'

const isTribal = (l: LangCode): l is TribalLang => l === 'sat' || l === 'hoc' || l === 'unr'

const bigrams = (s: string) => {
  const out = new Map<string, number>()
  for (let i = 0; i < s.length - 1; i++) {
    const g = s.slice(i, i + 2)
    out.set(g, (out.get(g) ?? 0) + 1)
  }
  return out
}

export function similarity(a: string, b: string): number {
  if (a === b) return 1
  if (a.length < 2 || b.length < 2) return 0
  const A = bigrams(a)
  const B = bigrams(b)
  let overlap = 0
  for (const [g, n] of A) overlap += Math.min(n, B.get(g) ?? 0)
  return (2 * overlap) / (a.length - 1 + b.length - 1)
}

const FUZZY_MIN = 0.82
const filled = (e?: GlossaryEntry) => !!e && (!!e.native || !!e.alt)

export interface BuiltinWord {
  hi: string
  en: string
  sat: { native: string; alt: string }
  hoc: { native: string; alt: string }
  unr: { native: string; alt: string }
}

export const BUILTIN_LEXICON: BuiltinWord[] = [
  // Greetings & Classroom Sentences
  { hi: 'जोहार', en: 'Johar (Greetings)', sat: { native: 'ᱡᱚᱦᱟᱨ', alt: 'Johar' }, hoc: { native: '𑢮𑢩𑢹𑢡𑢼', alt: 'Johar' }, unr: { native: 'जोहार', alt: 'Johar' } },
  { hi: 'नमस्ते', en: 'Hello', sat: { native: 'ᱡᱚᱦᱟᱨ', alt: 'Johar' }, hoc: { native: '𑢮𑢩𑢹𑢡𑢼', alt: 'Johar' }, unr: { native: 'जोहार', alt: 'Johar' } },
  { hi: 'धन्यवाद', en: 'Thank you', sat: { native: 'ᱥᱟᱨᱦᱟᱣ', alt: 'Sarhao' }, hoc: { native: '𑢾𑢡𑢼𑢹𑢡𑢤', alt: 'Sarhao' }, unr: { native: 'सरहाव', alt: 'Sarhao' } },
  { hi: 'हाँ', en: 'Yes', sat: { native: 'ᱦᱮᱸ', alt: 'Hen' }, hoc: { native: '𑢹𑢨', alt: 'He' }, unr: { native: 'हे', alt: 'He' } },
  { hi: 'नहीं', en: 'No', sat: { native: 'ᱵᱟᱝ', alt: 'Bang' }, hoc: { native: '𑢷𑢡𑢪', alt: 'Bang' }, unr: { native: 'बाङ', alt: 'Bang' } },
  { hi: 'तुम्हारा नाम क्या है?', en: 'What is your name?', sat: { native: 'ᱟᱢᱟᱜ ᱧᱩᱛᱩᱢ ᱫᱚ ᱪᱮᱫ ᱠᱟᱱᱟ?', alt: 'Amak nyutum do ched kana?' }, hoc: { native: '𑢡𑢶𑢡𑢹 𑢳𑢣𑢵𑢣𑢶 𑢯𑢢𑢬𑢡𑢳𑢡?', alt: 'Ama nutum chikana?' }, unr: { native: 'अमाः नुतुम चिकाना?', alt: 'Ama nutum chikana?' } },
  { hi: 'आप कैसे हैं?', en: 'How are you?', sat: { native: 'ᱪᱮᱫ ᱞᱮᱠᱟ ᱢᱮᱱᱟᱢᱟ?', alt: 'Ched leka menama?' }, hoc: { native: '𑢯𑢢𑢺𑢬𑢡 𑢶𑢨𑢳𑢡𑢶𑢡?', alt: 'Chilka menama?' }, unr: { native: 'चिलका मेनामा?', alt: 'Chilka menama?' } },
  { hi: 'मैं ठीक हूँ।', en: 'I am fine.', sat: { native: 'ᱤᱧ ᱫᱚ ᱵᱮᱥ ᱜᱮᱭᱟᱧ।', alt: 'In do bes geyan.' }, hoc: { native: '𑢡𑢢𑢭 𑢷𑢣𑢫𑢢𑢳 𑢶𑢨𑢳𑢡𑢭𑢡।', alt: 'Ain bugin menaina.' }, unr: { native: 'अइञ बुगिन मेनाइञा।', alt: 'Ain bugin menaina.' } },
  { hi: 'ध्यान से सुनो।', en: 'Listen carefully.', sat: { native: 'ᱢᱚᱱ ᱞᱟᱜᱟᱣ ᱠᱟᱛᱮ ᱟᱸᱡᱚᱢ ᱢᱮ।', alt: 'Mon lagao kate anjom me.' }, hoc: { native: '𑢶𑢩𑢳 𑢺𑢡𑢫𑢡𑢤 𑢬𑢡𑢵𑢨 𑢡𑢥𑢣𑢶 𑢶𑢨।', alt: 'Mon lagao kate ayum me.' }, unr: { native: 'मोन लगाव कते अयुम मे।', alt: 'Mon lagao kate ayum me.' } },
  { hi: 'मेरे साथ बोलो।', en: 'Say it with me.', sat: { native: 'ᱤᱧ ᱥᱟᱶᱛᱮ ᱨᱚᱲ ᱢᱮ।', alt: 'In saonte ror me.' }, hoc: { native: '𑢡𑢢𑢭 𑢺𑢩𑢫𑢡𑢵𑢨 𑢬𑢡𑢮𑢢 𑢶𑢨।', alt: 'Ain logate kaji me.' }, unr: { native: 'अइञ लोगते काजि मे।', alt: 'Ain logate kaji me.' } },
  { hi: 'फिर मिलेंगे।', en: 'See you again.', sat: { native: 'ᱟᱨᱦᱚᱸ ᱵᱚᱱ ᱧᱟᱯᱟᱢᱟ।', alt: 'Arhon bon nyapama.' }, hoc: { native: '𑢡𑢼𑢩 𑢷𑢣 𑢳𑢡𑢸𑢡𑢶𑢡।', alt: 'Aro bu napama.' }, unr: { native: 'अरो बु नपामा।', alt: 'Aro bu napama.' } },

  // Family
  { hi: 'माँ', en: 'Mother', sat: { native: 'ᱟᱭᱳ', alt: 'Ayo' }, hoc: { native: '𑢨𑢪𑢫𑢡', alt: 'Enga' }, unr: { native: 'एंगा', alt: 'Enga' } },
  { hi: 'पिता', en: 'Father', sat: { native: 'ᱵᱟᱵᱟ', alt: 'Baba' }, hoc: { native: '𑢡𑢸𑢣', alt: 'Apu' }, unr: { native: 'अपु', alt: 'Apu' } },
  { hi: 'भाई', en: 'Brother', sat: { native: 'ᱵᱚᱭᱦᱟ', alt: 'Boyha' }, hoc: { native: '𑢹𑢫𑢡', alt: 'Haga' }, unr: { native: 'हगा', alt: 'Haga' } },
  { hi: 'बहन', en: 'Sister', sat: { native: 'ᱢᱤᱥᱨᱟ', alt: 'Misra' }, hoc: { native: '𑢶𑢢𑢾𑢢', alt: 'Misi' }, unr: { native: 'मिसि', alt: 'Misi' } },
  { hi: 'दादी', en: 'Grandmother', sat: { native: 'ᱜᱚᱲᱚᱢ ᱟᱭᱳ', alt: 'Gorom Ayo' }, hoc: { native: '𑢮𑢢𑢥𑢡', alt: 'Jiya' }, unr: { native: 'जिया', alt: 'Jiya' } },
  { hi: 'दादा', en: 'Grandfather', sat: { native: 'ᱜᱚᱲᱚᱢ ᱵᱟᱵᱟ', alt: 'Gorom Baba' }, hoc: { native: '𑢵𑢡𑢵𑢡', alt: 'Tata' }, unr: { native: 'ताता', alt: 'Tata' } },
  { hi: 'बच्चा', en: 'Baby', sat: { native: 'ᱜᱤᱫᱽᱨᱟᱹ', alt: 'Gidra' }, hoc: { native: '𑢹𑢩𑢳', alt: 'Hon' }, unr: { native: 'होन', alt: 'Hon' } },
  { hi: 'घर', en: 'Home', sat: { native: 'ᱚᱲᱟᱜ', alt: 'Orak' }, hoc: { native: '𑢩𑢻𑢡', alt: 'Ora' }, unr: { native: 'ओड़ाः', alt: 'Ora' } },
  { hi: 'यह मेरा परिवार है।', en: 'This is my family.', sat: { native: 'ᱱᱚᱣᱟ ᱫᱚ ᱤᱧᱟᱜ ᱜᱷᱟᱨᱚᱸᱡᱽ ᱠᱟᱱᱟ।', alt: 'Nowa do inak gharonj kana.' }, hoc: { native: '𑢳𑢨𑢡 𑢡𑢢𑢭𑢡 𑢫𑢹𑢡𑢼𑢩𑢳𑢮 𑢵𑢡𑢳𑢡।', alt: 'Nea aina gharonj tana.' }, unr: { native: 'नेआ अइञाः घारोंज तना।', alt: 'Nea aina gharonj tana.' } },
  { hi: 'यह मेरी माँ है।', en: 'This is my mother.', sat: { native: 'ᱱᱩᱭ ᱫᱚ ᱤᱧ ᱟᱭᱳ ᱠᱟᱱᱟᱭ।', alt: 'Nui do in ayo kanay.' }, hoc: { native: '𑢳𑢢 𑢡𑢢𑢭 𑢨𑢪𑢫𑢡 𑢵𑢡𑢳𑢡𑢥।', alt: 'Ni ain enga tanai.' }, unr: { native: 'नि अइञ एंगा तनाइ।', alt: 'Ni ain enga tanai.' } },
  { hi: 'यह मेरे पिता हैं।', en: 'This is my father.', sat: { native: 'ᱱᱩᱭ ᱫᱚ ᱤᱧ ᱵᱟᱵᱟ ᱠᱟᱱᱟᱭ।', alt: 'Nui do in baba kanay.' }, hoc: { native: '𑢳𑢢 𑢡𑢢𑢭 𑢡𑢸𑢣 𑢵𑢡𑢳𑢡𑢥।', alt: 'Ni ain apu tanai.' }, unr: { native: 'नि अइञ अपु तनाइ।', alt: 'Ni ain apu tanai.' } },
  { hi: 'आपके घर में कौन-कौन है?', en: 'Who lives in your home?', sat: { native: 'ᱟᱯᱮ ᱚᱲᱟᱜ ᱨᱮ ᱚᱠᱚᱭ ᱠᱚ ᱢᱮᱱᱟᱜ ᱠᱚᱣᱟ?', alt: 'Ape orak re okoy ko menak kowa?' }, hoc: { native: '𑢡𑢸𑢨 𑢩𑢻𑢡 𑢼𑢨 𑢩𑢬𑢩𑢥 𑢬𑢩 𑢶𑢨𑢳𑢡𑢹 𑢬𑢩𑢡?', alt: 'Ape ora re okoe ko mena koa?' }, unr: { native: 'अपे ओड़ाः रे ओकोए को मेनाः कोआ?', alt: 'Ape ora re okoe ko mena koa?' } },
  { hi: 'हम साथ रहते हैं।', en: 'We live together.', sat: { native: 'ᱟᱞᱮ ᱥᱟᱶᱛᱮ ᱞᱮ ᱛᱟᱦᱮᱸᱱᱟ।', alt: 'Ale saonte le tahena.' }, hoc: { native: '𑢡𑢺𑢨 𑢺𑢩𑢫𑢡𑢵𑢨 𑢺𑢨 𑢵𑢡𑢢𑢳𑢡।', alt: 'Ale logate le taina.' }, unr: { native: 'अले लोगते ले तइना।', alt: 'Ale logate le taina.' } },

  // Numbers 1 to 10 & Counting Sentences
  { hi: 'एक', en: 'One', sat: { native: 'ᱢᱤᱫ', alt: "Mit'" }, hoc: { native: '𑢶𑢢𑢥𑢡𑢴', alt: 'Miyad' }, unr: { native: 'मियद्', alt: 'Miyad' } },
  { hi: 'दो', en: 'Two', sat: { native: 'ᱵᱟᱨ', alt: 'Bar' }, hoc: { native: '𑢷𑢡𑢼𑢢𑢥𑢡', alt: 'Bariya' }, unr: { native: 'बरिया', alt: 'Bariya' } },
  { hi: 'तीन', en: 'Three', sat: { native: 'ᱯᱮ', alt: 'Pe' }, hoc: { native: '𑢡𑢸𑢢𑢥𑢡', alt: 'Apiya' }, unr: { native: 'अपिया', alt: 'Apiya' } },
  { hi: 'चार', en: 'Four', sat: { native: 'ᱯᱚᱱ', alt: 'Pon' }, hoc: { native: '𑢣𑢸𑢣𑢳𑢢𑢥𑢡', alt: 'Upuniya' }, unr: { native: 'उपुनिया', alt: 'Upuniya' } },
  { hi: 'पाँच', en: 'Five', sat: { native: 'ᱢᱚᱬᱮ', alt: 'Mone' }, hoc: { native: '𑢶𑢩𑢥𑢡', alt: 'Moya' }, unr: { native: 'मोंड़ेया', alt: 'Monreya' } },
  { hi: 'छह', en: 'Six', sat: { native: 'ᱛᱩᱨᱩᱭ', alt: 'Turui' }, hoc: { native: '𑢵𑢣𑢼𑢣𑢢𑢥𑢡', alt: 'Turuiya' }, unr: { native: 'तुरिया', alt: 'Turiya' } },
  { hi: 'सात', en: 'Seven', sat: { native: 'ᱮᱭᱟᱭ', alt: 'Eae' }, hoc: { native: '𑢡𑢢𑢥𑢡', alt: 'Aiya' }, unr: { native: 'एया', alt: 'Eya' } },
  { hi: 'आठ', en: 'Eight', sat: { native: 'ᱤᱨᱟᱹᱞ', alt: 'Iral' }, hoc: { native: '𑢢𑢼𑢢𑢺𑢢𑢥𑢡', alt: 'Iriliya' }, unr: { native: 'इरलिया', alt: 'Irliya' } },
  { hi: 'नौ', en: 'Nine', sat: { native: 'ᱟᱨᱮ', alt: 'Are' }, hoc: { native: '𑢡𑢼𑢨𑢥𑢡', alt: 'Areya' }, unr: { native: 'अरेया', alt: 'Areya' } },
  { hi: 'दस', en: 'Ten', sat: { native: 'ᱜᱮᱞ', alt: 'Gel' }, hoc: { native: '𑢫𑢨𑢺𑢨𑢥𑢡', alt: 'Geleya' }, unr: { native: 'गेलेया', alt: 'Geleya' } },
  { hi: 'चलो गिनती करें।', en: 'Let us count.', sat: { native: 'ᱫᱮᱞᱟ ᱵᱚᱱ ᱞᱮᱠᱷᱟᱭᱟ।', alt: 'Dela bon lekhaya.' }, hoc: { native: '𑢴𑢩𑢺𑢡 𑢷𑢣 𑢺𑢨𑢬𑢡𑢥𑢡।', alt: 'Dola bu lekhaya.' }, unr: { native: 'दोला बु लेखाया।', alt: 'Dola bu lekhaya.' } },
  { hi: 'कितने आम हैं?', en: 'How many mangoes are there?', sat: { native: 'ᱛᱤᱱᱟᱹᱜ ᱩᱞ ᱢᱮᱱᱟᱜᱼᱟ?', alt: 'Tinak ul menak-a?' }, hoc: { native: '𑢯𑢢𑢶𑢢𑢳 𑢣𑢺𑢢 𑢶𑢨𑢳𑢡𑢹?', alt: 'Chimin uli mena?' }, unr: { native: 'चिमिन उलि मेनाः?', alt: 'Chimin uli mena?' } },
  { hi: 'अपनी उँगलियाँ गिनो।', en: 'Count your fingers.', sat: { native: 'ᱟᱢᱟᱜ ᱠᱟᱹᱴᱩᱵ ᱠᱚ ᱞᱮᱠᱷᱟᱭ ᱢᱮ।', alt: 'Amak katub ko lekhai me.' }, hoc: { native: '𑢡𑢶𑢡𑢹 𑢫𑢡𑢳𑢴𑢡 𑢺𑢨𑢬𑢡 𑢶𑢨।', alt: 'Ama ganda lekha me.' }, unr: { native: 'अमाः गंडा लेखा मे।', alt: 'Ama ganda lekha me.' } },
  { hi: 'अपनी उँगलियाँ गिनो', en: 'Count your fingers', sat: { native: 'ᱟᱢᱟᱜ ᱠᱟᱹᱴᱩᱵ ᱠᱚ ᱞᱮᱠᱷᱟᱭ ᱢᱮ', alt: 'Amak katub ko lekhai me' }, hoc: { native: '𑢡𑢶𑢡𑢹 𑢫𑢡𑢳𑢴𑢡 𑢺𑢨𑢬𑢡 𑢶𑢨', alt: 'Ama ganda lekha me' }, unr: { native: 'अमाः गंडा लेखा मे', alt: 'Ama ganda lekha me' } },

  // Body Parts
  { hi: 'आँख', en: 'Eye', sat: { native: 'ᱢᱮᱫ', alt: 'Med' }, hoc: { native: '𑢶𑢨𑢴', alt: 'Med' }, unr: { native: 'मेद्', alt: 'Med' } },
  { hi: 'कान', en: 'Ear', sat: { native: 'ᱞᱩᱛᱩᱨ', alt: 'Lutur' }, hoc: { native: '𑢺𑢣𑢵𑢣𑢼', alt: 'Lutur' }, unr: { native: 'लुतुर', alt: 'Lutur' } },
  { hi: 'नाक', en: 'Nose', sat: { native: 'ᱢᱩᱸ', alt: 'Mu' }, hoc: { native: '𑢶𑢣', alt: 'Mu' }, unr: { native: 'मु', alt: 'Mu' } },
  { hi: 'मुँह', en: 'Mouth', sat: { native: 'ᱢᱚᱪᱟ', alt: 'Mocha' }, hoc: { native: '𑢡𑢡', alt: 'Aa' }, unr: { native: 'आ', alt: 'Aa' } },
  { hi: 'हाथ', en: 'Hand', sat: { native: 'ᱛᱤ', alt: 'Ti' }, hoc: { native: '𑢵𑢢', alt: 'Ti' }, unr: { native: 'ती', alt: 'Ti' } },
  { hi: 'पैर', en: 'Foot', sat: { native: 'ᱡᱟᱸᱜᱟ', alt: 'Janga' }, hoc: { native: '𑢬𑢡𑢲𑢡', alt: 'Kata' }, unr: { native: 'कटा', alt: 'Kata' } },
  { hi: 'दाँत', en: 'Tooth', sat: { native: 'ᱰᱟᱴᱟ', alt: 'Data' }, hoc: { native: '𑢱𑢡𑢲𑢡', alt: 'Data' }, unr: { native: 'डाटा', alt: 'Data' } },
  { hi: 'यह मेरी आँख है।', en: 'This is my eye.', sat: { native: 'ᱱᱚᱣᱟ ᱫᱚ ᱤᱧᱟᱜ ᱢᱮᱫ ᱠᱟᱱᱟ।', alt: 'Nowa do inak med kana.' }, hoc: { native: '𑢳𑢨𑢡 𑢡𑢢𑢭𑢡 𑢶𑢨𑢴 𑢵𑢡𑢳𑢡।', alt: 'Nea aina med tana.' }, unr: { native: 'नेआ अइञाः मेद् तना।', alt: 'Nea aina med tana.' } },
  { hi: 'हम आँखों से देखते हैं।', en: 'We see with our eyes.', sat: { native: 'ᱟᱵᱚ ᱫᱚ ᱢᱮᱫ ᱛᱮ ᱵᱚᱱ ᱧᱮᱞᱟ।', alt: 'Abo do med te bon nela.' }, hoc: { native: '𑢡𑢷𑢣 𑢶𑢨𑢴 𑢵𑢨 𑢷𑢣 𑢳𑢨𑢺𑢡।', alt: 'Abu med te bu nela.' }, unr: { native: 'अबु मेद् ते बु नेला।', alt: 'Abu med te bu nela.' } },
  { hi: 'हम कानों से सुनते हैं।', en: 'We hear with our ears.', sat: { native: 'ᱟᱵᱚ ᱫᱚ ᱞᱩᱛᱩᱨ ᱛᱮ ᱵᱚᱱ ᱟᱸᱡᱚᱢᱟ।', alt: 'Abo do lutur te bon anjoma.' }, hoc: { native: '𑢡𑢷𑢣 𑢺𑢣𑢵𑢣𑢼 𑢵𑢨 𑢷𑢣 𑢡𑢥𑢣𑢶𑢡।', alt: 'Abu lutur te bu ayuma.' }, unr: { native: 'अबु लुतुर ते बु अयुमा।', alt: 'Abu lutur te bu ayuma.' } },
  { hi: 'अपने हाथ ऊपर करो।', en: 'Raise your hands.', sat: { native: 'ᱟᱢᱟᱜ ᱛᱤ ᱪᱮᱛᱟᱱ ᱨᱟᱠᱟᱵ ᱢᱮ।', alt: 'Amak ti chetan rakab me.' }, hoc: { native: '𑢡𑢶𑢡𑢹 𑢵𑢢 𑢯𑢨𑢵𑢡𑢳 𑢼𑢡𑢬𑢡𑢷 𑢶𑢨।', alt: 'Ama ti chetan rakab me.' }, unr: { native: 'अमाः ती चेतन रकाब मे।', alt: 'Ama ti chetan rakab me.' } },
  { hi: 'अपनी नाक छुओ।', en: 'Touch your nose.', sat: { native: 'ᱟᱢᱟᱜ ᱢᱩᱸ ᱡᱚᱴᱮᱫ ᱢᱮ।', alt: 'Amak mu joted me.' }, hoc: { native: '𑢡𑢶𑢡𑢹 𑢶𑢣 𑢮𑢣𑢲𑢢𑢴 𑢶𑢨।', alt: 'Ama mu jutid me.' }, unr: { native: 'अमाः मु जुतिद् मे।', alt: 'Ama mu jutid me.' } },

  // Fruits & Animals
  { hi: 'आम', en: 'Mango', sat: { native: 'ᱩᱞ', alt: 'Ul' }, hoc: { native: '𑢣𑢺𑢢', alt: 'Uli' }, unr: { native: 'उलि', alt: 'Uli' } },
  { hi: 'केला', en: 'Banana', sat: { native: 'ᱠᱟᱭᱨᱟ', alt: 'Kaira' }, hoc: { native: '𑢬𑢡𑢻𑢡𑢺', alt: 'Kadal' }, unr: { native: 'कड़ाल', alt: 'Kadal' } },
  { hi: 'सेब', en: 'Apple', sat: { native: 'ᱥᱮᱵ', alt: 'Seb' }, hoc: { native: '𑢾𑢨𑢷', alt: 'Seb' }, unr: { native: 'सेब', alt: 'Seb' } },
  { hi: 'गाय', en: 'Cow', sat: { native: 'ᱜᱟᱹᱭ', alt: 'Gai' }, hoc: { native: '𑢫𑢣𑢰𑢢', alt: 'Gundi' }, unr: { native: 'गई', alt: 'Gai' } },
  { hi: 'बकरी', en: 'Goat', sat: { native: 'ᱢᱮᱨᱚᱢ', alt: 'Merom' }, hoc: { native: '𑢶𑢨𑢼𑢩𑢶', alt: 'Merom' }, unr: { native: 'मेरोम', alt: 'Merom' } },
  { hi: 'कुत्ता', en: 'Dog', sat: { native: 'ᱥᱮᱛᱟ', alt: 'Seta' }, hoc: { native: '𑢾𑢨𑢵𑢡', alt: 'Seta' }, unr: { native: 'सेता', alt: 'Seta' } },
  { hi: 'मुर्गी', en: 'Hen', sat: { native: 'ᱥᱤᱢ', alt: 'Sim' }, hoc: { native: '𑢾𑢢𑢶', alt: 'Sim' }, unr: { native: 'सिम', alt: 'Sim' } },
  { hi: 'मछली', en: 'Fish', sat: { native: 'ᱦᱟᱹᱠᱩ', alt: 'Haku' }, hoc: { native: '𑢹𑢡𑢬𑢣', alt: 'Haku' }, unr: { native: 'हाकु', alt: 'Haku' } },
  { hi: 'यह आम है।', en: 'This is a mango.', sat: { native: 'ᱱᱚᱣᱟ ᱫᱚ ᱩᱞ ᱠᱟᱱᱟ।', alt: 'Nowa do ul kana.' }, hoc: { native: '𑢳𑢨𑢡 𑢣𑢺𑢢 𑢵𑢡𑢳𑢡।', alt: 'Nea uli tana.' }, unr: { native: 'नेआ उलि तना।', alt: 'Nea uli tana.' } },
  { hi: 'आम मीठा होता है।', en: 'Mango is sweet.', sat: { native: 'ᱩᱞ ᱫᱚ ᱦᱮᱲᱮᱢ ᱜᱮᱭᱟ।', alt: 'Ul do herem geya.' }, hoc: { native: '𑢣𑢺𑢢 𑢾𑢢𑢷𑢢𑢺 𑢫𑢨𑢥𑢡।', alt: 'Uli sibil geya.' }, unr: { native: 'उलि सिबिल गेया।', alt: 'Uli sibil geya.' } },
  { hi: 'गाय दूध देती है।', en: 'The cow gives milk.', sat: { native: 'ᱜᱟᱹᱭ ᱛᱚᱣᱟ ᱭᱮ ᱮᱢᱚᱜᱼᱟ।', alt: 'Gai towa ye emok-a.' }, hoc: { native: '𑢫𑢣𑢰𑢢 𑢵𑢩𑢡 𑢨𑢶𑢡।', alt: 'Gundi toa ema.' }, unr: { native: 'गई तोआ एमा।', alt: 'Gai toa ema.' } },
  { hi: 'मछली पानी में रहती है।', en: 'Fish live in water.', sat: { native: 'ᱦᱟᱹᱠᱩ ᱫᱟᱜ ᱨᱮ ᱠᱚ ᱛᱟᱦᱮᱸᱱᱟ।', alt: 'Haku dak re ko tahena.' }, hoc: { native: '𑢹𑢡𑢬𑢣 𑢴𑢡𑢹 𑢼𑢨 𑢬𑢩 𑢵𑢡𑢢𑢳𑢡।', alt: 'Haku da re ko taina.' }, unr: { native: 'हाकु दाः रे को तइना।', alt: 'Haku da re ko taina.' } },
  { hi: 'आपको कौन सा फल पसंद है?', en: 'Which fruit do you like?', sat: { native: 'ᱟᱢ ᱫᱚ ᱚᱠᱟ ᱡᱚ ᱠᱩᱥᱤᱭᱟᱜᱼᱟ?', alt: 'Am do oka jo kusiyak-a?' }, hoc: { native: '𑢡𑢶 𑢩𑢬𑢡 𑢮𑢩 𑢬𑢣𑢾𑢢𑢥𑢡?', alt: 'Am oka jo kusiya?' }, unr: { native: 'अम ओका जो कुसिया?', alt: 'Am oka jo kusiya?' } },

  // Colours
  { hi: 'लाल', en: 'Red', sat: { native: 'ᱟᱨᱟᱜ', alt: 'Arak' }, hoc: { native: '𑢡𑢼𑢡', alt: 'Ara' }, unr: { native: 'अराः', alt: 'Ara' } },
  { hi: 'नीला', en: 'Blue', sat: { native: 'ᱞᱤᱞ', alt: 'Lil' }, hoc: { native: '𑢺𑢢𑢺', alt: 'Lil' }, unr: { native: 'लील', alt: 'Lil' } },
  { hi: 'पीला', en: 'Yellow', sat: { native: 'ᱥᱟᱥᱟᱝ', alt: 'Sasang' }, hoc: { native: '𑢾𑢡𑢾𑢡𑢪', alt: 'Sasang' }, unr: { native: 'सासाङ', alt: 'Sasang' } },
  { hi: 'हरा', en: 'Green', sat: { native: 'ᱦᱟᱹᱨᱭᱟᱹᱲ', alt: 'Hariyar' }, hoc: { native: '𑢹𑢡𑢼𑢢𑢥𑢡𑢼', alt: 'Hariyar' }, unr: { native: 'हरियार', alt: 'Hariyar' } },
  { hi: 'काला', en: 'Black', sat: { native: 'ᱦᱮᱸᱫᱮ', alt: 'Hende' }, hoc: { native: '𑢹𑢨𑢳𑢴𑢨', alt: 'Hende' }, unr: { native: 'हेंदे', alt: 'Hende' } },
  { hi: 'सफ़ेद', en: 'White', sat: { native: 'ᱯᱩᱸᱰ', alt: 'Pund' }, hoc: { native: '𑢸𑢣𑢰𑢢', alt: 'Pundi' }, unr: { native: 'पुंडी', alt: 'Pundi' } },
  { hi: 'नारंगी', en: 'Orange', sat: { native: 'ᱠᱚᱢᱞᱟ', alt: 'Komla' }, hoc: { native: '𑢬𑢩𑢶𑢺𑢡', alt: 'Komla' }, unr: { native: 'कोमला', alt: 'Komla' } },
  { hi: 'यह कौन सा रंग है?', en: 'Which colour is this?', sat: { native: 'ᱱᱚᱣᱟ ᱫᱚ ᱚᱠᱟ ᱨᱚᱝ ᱠᱟᱱᱟ?', alt: 'Nowa do oka rong kana?' }, hoc: { native: '𑢳𑢨𑢡 𑢩𑢬𑢡 𑢼𑢩𑢪 𑢵𑢡𑢳𑢡?', alt: 'Nea oka rong tana?' }, unr: { native: 'नेआ ओका रोंग तना?', alt: 'Nea oka rong tana?' } },
  { hi: 'यह लाल रंग है।', en: 'This is red.', sat: { native: 'ᱱᱚᱣᱟ ᱫᱚ ᱟᱨᱟᱜ ᱨᱚᱝ ᱠᱟᱱᱟ।', alt: 'Nowa do arak rong kana.' }, hoc: { native: '𑢳𑢨𑢡 𑢡𑢼𑢡 𑢼𑢩𑢪 𑢵𑢡𑢳𑢡।', alt: 'Nea ara rong tana.' }, unr: { native: 'नेआ अराः रोंग तना।', alt: 'Nea ara rong tana.' } },
  { hi: 'पत्ता हरा होता है।', en: 'A leaf is green.', sat: { native: 'ᱥᱟᱠᱟᱢ ᱫᱚ ᱦᱟᱹᱨᱭᱟᱹᱲ ᱜᱮᱭᱟ।', alt: 'Sakam do hariyar geya.' }, hoc: { native: '𑢾𑢡𑢬𑢡𑢶 𑢹𑢡𑢼𑢢𑢥𑢡𑢼 𑢫𑢨𑢥𑢡।', alt: 'Sakam hariyar geya.' }, unr: { native: 'साकाम हरियार गेया।', alt: 'Sakam hariyar geya.' } },
  { hi: 'आसमान नीला है।', en: 'The sky is blue.', sat: { native: 'ᱥᱮᱨᱢᱟ ᱫᱚ ᱞᱤᱞ ᱜᱮᱭᱟ।', alt: 'Serma do lil geya.' }, hoc: { native: '𑢾𑢨𑢼𑢶𑢡 𑢺𑢢𑢺 𑢫𑢨𑢥𑢡।', alt: 'Serma lil geya.' }, unr: { native: 'सेरमा लील गेया।', alt: 'Serma lil geya.' } },
  { hi: 'आपका पसंदीदा रंग कौन सा है?', en: 'What is your favourite colour?', sat: { native: 'ᱟᱢᱟᱜ ᱠᱩᱥᱤᱭᱟᱜ ᱨᱚᱝ ᱫᱚ ᱚᱠᱟ ᱠᱟᱱᱟ?', alt: 'Amak kusiyak rong do oka kana?' }, hoc: { native: '𑢡𑢶𑢡𑢹 𑢬𑢣𑢾𑢢 𑢼𑢩𑢪 𑢩𑢬𑢡 𑢵𑢡𑢳𑢡?', alt: 'Ama kusi rong oka tana?' }, unr: { native: 'अमाः कुसि रोंग ओका तना?', alt: 'Ama kusi rong oka tana?' } },

  // Common Classroom & Daily Words
  { hi: 'पानी', en: 'Water', sat: { native: 'ᱫᱟᱜ', alt: 'Dak' }, hoc: { native: '𑢴𑢡𑢹', alt: 'Da' }, unr: { native: 'दाः', alt: 'Da' } },
  { hi: 'पेड़', en: 'Tree', sat: { native: 'ᱫᱟᱨᱮ', alt: 'Dare' }, hoc: { native: '𑢴𑢡𑢼𑢣', alt: 'Daru' }, unr: { native: 'दारु', alt: 'Daru' } },
  { hi: 'सूरज', en: 'Sun', sat: { native: 'ᱥᱤᱧ ᱪᱟᱸᱫᱚ', alt: 'Sin Chando' }, hoc: { native: '𑢾𑢢𑢪𑢫𑢢', alt: 'Singi' }, unr: { native: 'सिंगि', alt: 'Singi' } },
  { hi: 'चाँद', en: 'Moon', sat: { native: 'ᱧᱤᱸᱫᱟᱹ ᱪᱟᱸᱫᱚ', alt: 'Ninda Chando' }, hoc: { native: '𑢯𑢡𑢳𑢴𑢣', alt: 'Chandu' }, unr: { native: 'चांदुः', alt: 'Chandu' } },
  { hi: 'फूल', en: 'Flower', sat: { native: 'ᱵᱟᱦᱟ', alt: 'Baha' }, hoc: { native: '𑢷𑢡𑢹𑢡', alt: 'Baha' }, unr: { native: 'बाहा', alt: 'Baha' } },
  { hi: 'चिड़िया', en: 'Bird', sat: { native: 'ᱪᱮᱬᱮ', alt: 'Chene' }, hoc: { native: '𑢩𑢨', alt: 'Oe' }, unr: { native: 'ओए', alt: 'Oe' } },
  { hi: 'स्कूल', en: 'School', sat: { native: 'ᱤᱛᱩᱱ ᱟᱥᱲᱟ', alt: 'Itun Asra' }, hoc: { native: '𑢢𑢵𑢣𑢳 𑢩𑢻𑢡', alt: 'Itun Ora' }, unr: { native: 'इतुन ओड़ाः', alt: 'Itun Ora' } },
  { hi: 'किताब', en: 'Book', sat: { native: 'ᱯᱚᱛᱚᱵ', alt: 'Potob' }, hoc: { native: '𑢸𑢩𑢵𑢩𑢷', alt: 'Potob' }, unr: { native: 'पोतोब', alt: 'Potob' } },
  { hi: 'शिक्षक', en: 'Teacher', sat: { native: 'ᱢᱟᱪᱮᱛ', alt: 'Machet' }, hoc: { native: '𑢶𑢡𑢯𑢨𑢵', alt: 'Machet' }, unr: { native: 'माचेत', alt: 'Machet' } },
  { hi: 'बच्चे', en: 'Children', sat: { native: 'ᱜᱤᱫᱽᱨᱟᱹ ᱠᱚ', alt: 'Gidra ko' }, hoc: { native: '𑢹𑢩𑢳 𑢬𑢩', alt: 'Hon ko' }, unr: { native: 'होन को', alt: 'Hon ko' } },
  { hi: 'सुनो', en: 'Listen', sat: { native: 'ᱟᱸᱡᱚᱢ ᱢᱮ', alt: 'Anjom me' }, hoc: { native: '𑢡𑢥𑢣𑢶 𑢶𑢨', alt: 'Ayum me' }, unr: { native: 'अयुम मे', alt: 'Ayum me' } },
  { hi: 'बोलो', en: 'Speak', sat: { native: 'ᱨᱚᱲ ᱢᱮ', alt: 'Ror me' }, hoc: { native: '𑢬𑢡𑢮𑢢 𑢶𑢨', alt: 'Kaji me' }, unr: { native: 'काजि मे', alt: 'Kaji me' } },
  { hi: 'पढ़ो', en: 'Read', sat: { native: 'ᱯᱟᱲᱦᱟᱣ ᱢᱮ', alt: 'Parhao me' }, hoc: { native: '𑢸𑢡𑢻𑢹𑢡𑢤 𑢶𑢨', alt: 'Parhao me' }, unr: { native: 'पढ़ाव मे', alt: 'Parhao me' } },
  { hi: 'लिखो', en: 'Write', sat: { native: 'ᱚᱞ ᱢᱮ', alt: 'Ol me' }, hoc: { native: '𑢩𑢺 𑢶𑢨', alt: 'Ol me' }, unr: { native: 'ओल मे', alt: 'Ol me' } },
  { hi: 'गिनो', en: 'Count', sat: { native: 'ᱞᱮᱠᱷᱟᱭ ᱢᱮ', alt: 'Lekhai me' }, hoc: { native: '𑢺𑢨𑢬𑢡 𑢶𑢨', alt: 'Lekha me' }, unr: { native: 'लेखा मे', alt: 'Lekha me' } },
  { hi: 'आओ', en: 'Come', sat: { native: 'ᱦᱤᱡᱩᱜ ᱢᱮ', alt: 'Hijuk me' }, hoc: { native: '𑢹𑢢𑢮𑢣 𑢶𑢨', alt: 'Hiju me' }, unr: { native: 'हिजुः मे', alt: 'Hiju me' } },
  { hi: 'बैठो', en: 'Sit', sat: { native: 'ᱫᱩᱲᱩᱵ ᱢᱮ', alt: 'Durup me' }, hoc: { native: '𑢴𑢣𑢷 𑢶𑢨', alt: 'Dub me' }, unr: { native: 'दुब मे', alt: 'Dub me' } },
  { hi: 'देखो', en: 'Look', sat: { native: 'ᱧᱮᱞ ᱢᱮ', alt: 'Nel me' }, hoc: { native: '𑢳𑢨𑢺 𑢶𑢨', alt: 'Nel me' }, unr: { native: 'नेल मे', alt: 'Nel me' } },
  { hi: 'अपनी', en: 'Your', sat: { native: 'ᱟᱢᱟᱜ', alt: 'Amak' }, hoc: { native: '𑢡𑢶𑢡𑢹', alt: 'Ama' }, unr: { native: 'अमाः', alt: 'Ama' } },
  { hi: 'मेरा', en: 'My', sat: { native: 'ᱤᱧᱟᱜ', alt: 'Inak' }, hoc: { native: '𑢡𑢢𑢭𑢡', alt: 'Aina' }, unr: { native: 'अइञाः', alt: 'Aina' } },
  { hi: 'यह', en: 'This', sat: { native: 'ᱱᱚᱣᱟ', alt: 'Nowa' }, hoc: { native: '𑢳𑢨𑢡', alt: 'Nea' }, unr: { native: 'नेआ', alt: 'Nea' } },
  { hi: 'है', en: 'Is', sat: { native: 'ᱠᱟᱱᱟ', alt: 'Kana' }, hoc: { native: '𑢵𑢡𑢳𑢡', alt: 'Tana' }, unr: { native: 'तना', alt: 'Tana' } },
]

export const BUILTIN_BY_HI = new Map<string, BuiltinWord>(
  BUILTIN_LEXICON.map((w) => [normHi(w.hi), w]),
)

const EN_TO_HI: Record<string, string> = Object.fromEntries(
  BUILTIN_LEXICON.map((w) => [w.en.toLowerCase().replace(/[?.!]/g, ''), w.hi]),
)
Object.assign(EN_TO_HI, {
  hi: 'नमस्ते', welcome: 'जोहार', good: 'अच्छा', morning: 'सुप्रभात',
  child: 'बच्चा', what: 'क्या', is: 'है', this: 'यह',
  my: 'मेरा', name: 'नाम', today: 'आज', we: 'हम', learn: 'सीखेंगे',
  milk: 'दूध', rice: 'चावल', river: 'नदी', mountain: 'पहाड़', rain: 'बारिश',
  your: 'अपनी', fingers: 'उँगलियाँ',
})

const HI_TO_EN: Record<string, string> = Object.fromEntries(
  BUILTIN_LEXICON.map((w) => [normHi(w.hi), w.en]),
)

const OL_CHIKI_MAP: Record<string, string> = {
  a: 'ᱚ', b: 'ᱵ', c: 'ᱪ', d: 'ᱫ', e: 'ᱮ', f: 'ᱯᱷ', g: 'ᱜ', h: 'ᱦ', i: 'ᱤ',
  j: 'ᱡ', k: 'ᱠ', l: 'ᱞ', m: 'ᱢ', n: 'ᱱ', o: 'ᱳ', p: 'ᱯ', q: 'ᱠ', r: 'ᱨ',
  s: 'ᱥ', t: 'ᱛ', u: 'ᱩ', v: 'ᱣ', w: 'ᱣ', x: 'ᱠᱥ', y: 'ᱭ', z: 'ᱡ',
}

const WARANG_CITI_MAP: Record<string, string> = {
  a: '𑢡', b: '𑢷', c: '𑢯', d: '𑢴', e: '𑢨', f: '𑢸', g: '𑢫', h: '𑢹', i: '𑢢',
  j: '𑢮', k: '𑢬', l: '𑢺', m: '𑢶', n: '𑢳', o: '𑢩', p: '𑢸', q: '𑢬', r: '𑢼',
  s: '𑢾', t: '𑢵', u: '𑢣', v: '𑢿', w: '𑢤', x: '𑢬𑢾', y: '𑢥', z: '𑢮',
}

function toNativeScript(latin: string, lang: TribalLang): string {
  const map = lang === 'sat' ? OL_CHIKI_MAP : lang === 'hoc' ? WARANG_CITI_MAP : null
  if (!map) return latin
  return [...latin.toLowerCase()].map((ch) => map[ch] ?? ch).join('')
}

export function normalizeInputToHindi(text: string): string {
  const detected = detectLang(text)
  if (detected.lang !== 'en') return text
  const wholeEn = EN_TO_HI[text.trim().toLowerCase().replace(/[?.!]/g, '')]
  if (wholeEn) return wholeEn
  return text
    .split(/\s+/)
    .map((w) => {
      const clean = w.toLowerCase().replace(/[^a-z0-9]/g, '')
      return EN_TO_HI[clean] ?? w
    })
    .join(' ')
}

export function hindiToEnglish(text: string): string {
  const detected = detectLang(text)
  if (detected.lang === 'en') return text
  const wholeHi = HI_TO_EN[normHi(text)]
  if (wholeHi) return wholeHi
  return text
    .split(/\s+/)
    .map((w) => {
      const n = normHi(w)
      return HI_TO_EN[n] ?? displayText(w, 'en')
    })
    .join(' ')
}

export class GlossaryTranslator implements TranslationProvider {
  name = 'hybrid-glossary'

  async translate(text: string, from: LangCode, to: LangCode): Promise<Translation> {
    const t0 = performance.now()
    const raw = text.trim()
    if (!raw) {
      return {
        provider: this.name, confidence: 0, latencyMs: 0, verified: false,
        from, to, sourceText: text, available: false, native: '', alt: '', audioKey: '',
      }
    }

    if (to === 'hi') {
      if (isTribal(from)) {
        const all = await db.glossary.where('lang').equals(from).toArray()
        const q = raw.toLowerCase()
        const exact = all.find((e) => e.native?.toLowerCase() === q || e.alt?.toLowerCase() === q)
        if (exact) {
          return {
            provider: 'glossary-exact', confidence: 1, latencyMs: Math.round(performance.now() - t0),
            verified: exact.verified, from, to, sourceText: text, available: true,
            native: exact.hi, alt: hindiToEnglish(exact.hi), audioKey: exact.hiNorm,
          }
        }
        const bHit = BUILTIN_LEXICON.find(
          (w) => w[from].native.toLowerCase() === q || w[from].alt.toLowerCase() === q,
        )
        if (bHit) {
          return {
            provider: 'lexicon-exact', confidence: 0.95, latencyMs: Math.round(performance.now() - t0),
            verified: false, from, to, sourceText: text, available: true,
            native: bHit.hi, alt: bHit.en, audioKey: normHi(bHit.hi),
          }
        }
        // Token-by-token reverse lookup from tribal script/transliteration to Hindi
        const tokens = raw.split(/\s+/).filter(Boolean)
        const mappedHi: string[] = []
        let hits = 0
        for (const tok of tokens) {
          const cleanTok = tok.replace(/[?.!,]/g, '').toLowerCase()
          const gTok = all.find((e) => e.native?.toLowerCase() === cleanTok || e.alt?.toLowerCase() === cleanTok)
          if (gTok) {
            hits++
            mappedHi.push(gTok.hi)
            continue
          }
          const bTok = BUILTIN_LEXICON.find(
            (w) => w[from].native.toLowerCase() === cleanTok || w[from].alt.toLowerCase() === cleanTok,
          )
          if (bTok) {
            hits++
            mappedHi.push(bTok.hi)
          } else {
            mappedHi.push(tok)
          }
        }
        if (hits > 0) {
          const joinedHi = mappedHi.join(' ')
          return {
            provider: 'tribal-reverse-tokens', confidence: Math.max(0.8, hits / tokens.length), latencyMs: Math.round(performance.now() - t0),
            verified: false, from, to, sourceText: text, available: true,
            native: joinedHi, alt: hindiToEnglish(joinedHi), audioKey: normHi(joinedHi),
          }
        }
      }
      const hiOut = normalizeInputToHindi(raw)
      return {
        provider: 'hindi-bridge', confidence: 0.9, latencyMs: Math.round(performance.now() - t0),
        verified: false, from, to, sourceText: text, available: true,
        native: hiOut, alt: hindiToEnglish(hiOut), audioKey: normHi(hiOut),
      }
    }

    if (to === 'en') {
      const enOut = hindiToEnglish(raw)
      return {
        provider: 'english-bridge', confidence: 0.9, latencyMs: Math.round(performance.now() - t0),
        verified: false, from, to, sourceText: text, available: true,
        native: enOut, alt: raw, audioKey: normHi(raw),
      }
    }

    if (!isTribal(to)) {
      return {
        provider: this.name, confidence: 1, latencyMs: Math.round(performance.now() - t0),
        verified: false, from, to, sourceText: text, available: true,
        native: raw, alt: displayText(raw, 'en'), audioKey: normHi(raw),
      }
    }

    const hiSource = normalizeInputToHindi(raw)
    const whole = await this.lookup(normHi(hiSource), to)
    if (whole) {
      return {
        provider: whole.source,
        confidence: whole.score,
        latencyMs: Math.round(performance.now() - t0),
        verified: whole.verified,
        from,
        to,
        sourceText: text,
        available: true,
        native: whole.native,
        alt: whole.alt,
        matchedHi: whole.score < 1 ? whole.hi : undefined,
        audioKey: whole.hiNorm,
      }
    }

    // Word-by-word lookup + pure native script conversion (never leaving English words in Santali/Ho/Mundari)
    const tokens = hiSource.split(/\s+/).filter(Boolean)
    const nativeParts: string[] = []
    const altParts: string[] = []
    let matchedCount = 0

    for (const tok of tokens) {
      const n = normHi(tok)
      const hit = n ? await this.lookup(n, to) : null
      if (hit) {
        matchedCount++
        nativeParts.push(hit.native)
        altParts.push(hit.alt)
      } else {
        const phonetic = displayText(tok, 'en')
        altParts.push(phonetic)
        nativeParts.push(to === 'unr' ? tok : toNativeScript(phonetic, to))
      }
    }

    return {
      provider: matchedCount > 0 ? 'hybrid-dynamic' : 'script-bridge',
      confidence: tokens.length ? Math.max(0.75, matchedCount / tokens.length) : 0.75,
      latencyMs: Math.round(performance.now() - t0),
      verified: false,
      from,
      to,
      sourceText: text,
      available: true,
      native: nativeParts.join(' '),
      alt: altParts.join(' '),
      audioKey: normHi(hiSource),
    }
  }

  private async lookup(norm: string, to: TribalLang): Promise<{
    hi: string
    hiNorm: string
    native: string
    alt: string
    verified: boolean
    score: number
    source: string
  } | null> {
    if (!norm) return null
    const exact = await db.glossary.get(`${to}|${norm}`)
    if (filled(exact) && exact!.native) {
      return {
        hi: exact!.hi,
        hiNorm: exact!.hiNorm,
        native: exact!.native,
        alt: exact!.alt || exact!.native,
        verified: exact!.verified,
        score: 1,
        source: 'glossary-exact',
      }
    }
    const built = BUILTIN_BY_HI.get(norm)
    if (built) {
      return {
        hi: built.hi,
        hiNorm: norm,
        native: built[to].native,
        alt: built[to].alt,
        verified: exact?.verified ?? false,
        score: 1,
        source: 'lexicon-exact',
      }
    }
    if (filled(exact)) {
      return {
        hi: exact!.hi,
        hiNorm: exact!.hiNorm,
        native: exact!.native || exact!.alt,
        alt: exact!.alt,
        verified: exact!.verified,
        score: 1,
        source: 'glossary-exact',
      }
    }
    let best: { entry: GlossaryEntry; score: number } | null = null
    await db.glossary
      .where('lang')
      .equals(to)
      .each((entry) => {
        if (!filled(entry)) return
        const score = similarity(norm, entry.hiNorm)
        if (score >= FUZZY_MIN && (!best || score > best.score)) best = { entry, score }
      })
    if (best) {
      const b = (best as { entry: GlossaryEntry; score: number }).entry
      return {
        hi: b.hi,
        hiNorm: b.hiNorm,
        native: b.native || b.alt,
        alt: b.alt,
        verified: b.verified,
        score: (best as { entry: GlossaryEntry; score: number }).score,
        source: 'glossary-fuzzy',
      }
    }
    return null
  }
}

export class ServerTranslator implements TranslationProvider {
  name = 'server'

  async translate(text: string, from: LangCode, to: LangCode, ctx?: LessonContext): Promise<Translation> {
    const t0 = performance.now()
    const res = await fetch(`${API_URL}/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, from, to, lessonId: ctx?.lessonId }),
      signal: AbortSignal.timeout(2500),
    })
    if (!res.ok) throw new Error(`translate ${res.status}`)
    const body = await res.json()
    return {
      provider: body.provider ?? this.name,
      confidence: body.confidence ?? 0,
      latencyMs: Math.round(performance.now() - t0),
      verified: false,
      from,
      to,
      sourceText: text,
      available: !!body.available,
      native: body.native ?? '',
      alt: body.alt ?? '',
      audioKey: normHi(text),
    }
  }
}

export class ChainTranslator implements TranslationProvider {
  name = 'chain'
  private local = new GlossaryTranslator()
  private remote = new ServerTranslator()

  async translate(text: string, from: LangCode, to: LangCode, ctx?: LessonContext): Promise<Translation> {
    const local = await this.local.translate(text, from, to)
    if (local.verified || !API_URL || !isOnline()) return local
    try {
      const remote = await this.remote.translate(text, from, to, ctx)
      return remote.available ? remote : local
    } catch {
      return local
    }
  }
}