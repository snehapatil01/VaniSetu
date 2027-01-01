import { post } from './channel'
import { save } from './db'
import { detectLang, uid } from './lang'
import { translator } from './providers'
import { BUILTIN_LEXICON, hindiToEnglish } from './providers/translation'
import type { ClassRoom, Doubt, LangCode, TribalLang, User } from './types'

export const DOUBT_CARDS: {
  id: string
  icon: string
  hi: string
  en: string
  sat: string
  hoc: string
  unr: string
}[] = [
  { id: 'again', icon: '🔁', hi: 'फिर से बताइए', en: 'Please explain again', sat: 'ᱟᱨᱦᱚᱸ ᱞᱟᱹᱭ ᱢᱮ', hoc: '𑢡𑢼𑢩 𑢬𑢡𑢮𑢢 𑢶𑢨', unr: 'अरो काजि मे' },
  { id: 'slow', icon: '🐢', hi: 'धीरे बोलिए', en: 'Please speak slowly', sat: 'ᱵᱟᱹᱭ ᱵᱟᱹᱭ ᱛᱮ ᱨᱚᱲ ᱢᱮ', hoc: '𑢷𑢡𑢥 𑢷𑢡𑢥 𑢵𑢨 𑢬𑢡𑢮𑢢 𑢶𑢨', unr: 'बइ बइ ते काजि मे' },
  { id: 'what', icon: '❓', hi: 'इसका मतलब क्या है?', en: 'What does this mean?', sat: 'ᱱᱚᱣᱟ ᱨᱮᱱᱟᱜ ᱢᱮᱱᱮᱛ ᱫᱚ ᱪᱮᱫ?', hoc: '𑢳𑢨𑢡 𑢼𑢨𑢳𑢡 𑢶𑢨𑢳𑢨𑢵 𑢯𑢢𑢬𑢡𑢳𑢡?', unr: 'नेआ रेनाः मेनेत चिकाना?' },
  { id: 'lost', icon: '😕', hi: 'मुझे समझ नहीं आया', en: 'I did not understand', sat: 'ᱤᱧ ᱵᱟᱹᱧ ᱵᱩᱡᱷᱟᱹᱣ ᱞᱮᱫᱼᱟ', hoc: '𑢡𑢢𑢭 𑢬𑢡 𑢷𑢣𑢮𑢹𑢡𑢤 𑢬𑢨𑢴𑢡', unr: 'अइञ का बुझाव केदा' },
]

const COMMON_DOUBT_PHRASES: { patterns: string[]; hi: string; en: string }[] = [
  {
    patterns: ['did not understand', "didn't understand", 'not understand', 'understand the lesson', 'बुझाव', 'ᱵᱩᱡᱷᱟᱹᱣ', '𑢷𑢣𑢮𑢹𑢡𑢤', 'का बुझाव', 'बइ बुझाव', 'ᱵᱟᱹᱧ ᱵᱩᱡᱷᱟᱹᱣ', 'समझ नहीं'],
    hi: 'मुझे यह पाठ समझ नहीं आया',
    en: 'I did not understand this lesson',
  },
  {
    patterns: ['explain again', 'repeat', 'say again', 'अरो काजि', 'ᱟᱨᱦᱚᱸ ᱞᱟᱹᱭ', '𑢡𑢼𑢩 𑢬𑢡𑢮𑢢', 'फिर से'],
    hi: 'कृपया फिर से समझाइए',
    en: 'Please explain again',
  },
  {
    patterns: ['speak slowly', 'slowly', 'बइ बइ', 'ᱵᱟᱹᱭ ᱵᱟᱹᱭ', '𑢷𑢡𑢥 𑢷𑢡𑢥', 'धीरे'],
    hi: 'कृपया धीरे बोलिए',
    en: 'Please speak slowly',
  },
  {
    patterns: ['what does this mean', 'meaning', 'मेनेत', 'ᱢᱮᱱᱮᱛ', '𑢶𑢨𑢳𑢨𑢵', 'चिकाना', 'ᱪᱮᱫ', 'मतलब'],
    hi: 'इसका मतलब क्या है?',
    en: 'What does this mean?',
  },
]

const OL_CHIKI_TO_LATIN: Record<string, string> = {
  '\u1C5A': 'a', '\u1C5B': 't', '\u1C5C': 'g', '\u1C5D': 'ng', '\u1C5E': 'l', '\u1C5F': 'a',
  '\u1C60': 'k', '\u1C61': 'j', '\u1C62': 'm', '\u1C63': 'w', '\u1C64': 'i', '\u1C65': 's',
  '\u1C66': 'h', '\u1C67': 'ny', '\u1C68': 'r', '\u1C69': 'u', '\u1C6A': 'ch', '\u1C6B': 'd',
  '\u1C6C': 'n', '\u1C6D': 'y', '\u1C6E': 'e', '\u1C6F': 'p', '\u1C70': 'd', '\u1C71': 'n',
  '\u1C72': 'r', '\u1C73': 'o', '\u1C74': 't', '\u1C75': 'b', '\u1C76': 'w', '\u1C77': 'h',
  '\u1C78': 'n', '\u1C79': '', '\u1C7A': '', '\u1C7B': '', '\u1C7C': '', '\u1C7D': '',
}

const WARANG_TO_LATIN: Record<string, string> = {
  '\uD806\uDCA0': 'ng', '\uD806\uDCA1': 'a', '\uD806\uDCA2': 'i', '\uD806\uDCA3': 'u', '\uD806\uDCA4': 'o',
  '\uD806\uDCA5': 'y', '\uD806\uDCA6': 'ii', '\uD806\uDCA7': 'uu', '\uD806\uDCA8': 'e', '\uD806\uDCA9': 'o',
  '\uD806\uDCAA': 'ng', '\uD806\uDCAB': 'g', '\uD806\uDCAC': 'k', '\uD806\uDCAD': 'ny', '\uD806\uDCAE': 'j',
  '\uD806\uDCAF': 'ch', '\uD806\uDCB0': 'n', '\uD806\uDCB1': 'd', '\uD806\uDCB2': 't', '\uD806\uDCB3': 'n',
  '\uD806\uDCB4': 'd', '\uD806\uDCB5': 't', '\uD806\uDCB6': 'm', '\uD806\uDCB7': 'b', '\uD806\uDCB8': 'p',
  '\uD806\uDCB9': 'h', '\uD806\uDCBA': 'l', '\uD806\uDCBB': 'r', '\uD806\uDCBC': 'r', '\uD806\uDCBD': 's',
  '\uD806\uDCBE': 's', '\uD806\uDCBF': 'w',
}

function tribalScriptToReadable(text: string): string {
  let out = ''
  for (const ch of text) {
    out += OL_CHIKI_TO_LATIN[ch] ?? WARANG_TO_LATIN[ch] ?? ch
  }
  return out
}

const TRIBAL_WORD_TO_HI_EN: Record<string, { hi: string; en: string }> = {
  'johar': { hi: 'जोहार (नमस्ते)', en: 'Greetings (Hello)' },
  'sarhao': { hi: 'धन्यवाद', en: 'Thank you' },
  'he': { hi: 'हाँ', en: 'Yes' },
  'hen': { hi: 'हाँ', en: 'Yes' },
  'ka': { hi: 'नहीं', en: 'No' },
  'ban': { hi: 'नहीं', en: 'No' },
  'ain': { hi: 'मैं', en: 'I' },
  'in': { hi: 'मैं', en: 'I' },
  'aina': { hi: 'मेरा', en: 'My' },
  'inak': { hi: 'मेरा', en: 'My' },
  'am': { hi: 'तुम / आप', en: 'You' },
  'ama': { hi: 'तुम्हारा / आपका', en: 'Your' },
  'amak': { hi: 'तुम्हारा / आपका', en: 'Your' },
  'ape': { hi: 'आप लोग', en: 'You all' },
  'ale': { hi: 'हम लोग', en: 'We' },
  'abu': { hi: 'हम', en: 'We' },
  'abo': { hi: 'हम', en: 'We' },
  'nea': { hi: 'यह', en: 'This' },
  'nowa': { hi: 'यह', en: 'This' },
  'ni': { hi: 'यह', en: 'This' },
  'ena': { hi: 'वह', en: 'That' },
  'ona': { hi: 'वह', en: 'That' },
  'enka': { hi: 'ऐसा / इस तरह', en: 'like this / so' },
  'nenka': { hi: 'इस तरह', en: 'like this' },
  'dida': { hi: 'मदद / समझना', en: 'help / understand' },
  'denga': { hi: 'मदद', en: 'help' },
  'chikana': { hi: 'क्या है', en: 'what is' },
  'ched': { hi: 'क्या', en: 'what' },
  'chilka': { hi: 'कैसे', en: 'how' },
  'okoe': { hi: 'कौन', en: 'who' },
  'okoy': { hi: 'कौन', en: 'who' },
  'oka': { hi: 'कौन सा / कहाँ', en: 'which / where' },
  'chimin': { hi: 'कितना', en: 'how many' },
  'tinak': { hi: 'कितना', en: 'how many' },
  'tana': { hi: 'है', en: 'is' },
  'tanai': { hi: 'है', en: 'is' },
  'kana': { hi: 'है', en: 'is' },
  'kanay': { hi: 'है', en: 'is' },
  'mena': { hi: 'है', en: 'is there' },
  'menak': { hi: 'है', en: 'is there' },
  'geya': { hi: 'है', en: 'is' },
  'bujhao': { hi: 'समझना', en: 'understand' },
  'bujhau': { hi: 'समझना', en: 'understand' },
  'bujhaw': { hi: 'समझना', en: 'understand' },
  'kaji': { hi: 'बोलिए / बताइए', en: 'speak / explain' },
  'ror': { hi: 'बोलिए / बताइए', en: 'speak / explain' },
  'lai': { hi: 'बताइए', en: 'tell / explain' },
  'ayum': { hi: 'सुनना', en: 'listen' },
  'anjom': { hi: 'सुनना', en: 'listen' },
  'nel': { hi: 'देखना', en: 'see / look' },
  'ol': { hi: 'लिखना', en: 'write' },
  'parhao': { hi: 'पढ़ना', en: 'read' },
  'lekha': { hi: 'गिनना', en: 'count' },
  'lekhai': { hi: 'गिनना', en: 'count' },
  'itun': { hi: 'पढ़ाई / सीखना', en: 'study / learn' },
  'ora': { hi: 'घर', en: 'home' },
  'orak': { hi: 'घर', en: 'home' },
  'potob': { hi: 'किताब', en: 'book' },
  'machet': { hi: 'शिक्षक', en: 'teacher' },
  'hon': { hi: 'बच्चा', en: 'child' },
  'gidra': { hi: 'बच्चा', en: 'child' },
  'enga': { hi: 'माँ', en: 'mother' },
  'ayo': { hi: 'माँ', en: 'mother' },
  'apu': { hi: 'पिता', en: 'father' },
  'baba': { hi: 'पिता', en: 'father' },
  'haga': { hi: 'भाई', en: 'brother' },
  'boyha': { hi: 'भाई', en: 'brother' },
  'misi': { hi: 'बहन', en: 'sister' },
  'misra': { hi: 'बहन', en: 'sister' },
  'jiya': { hi: 'दादी', en: 'grandmother' },
  'tata': { hi: 'दादा', en: 'grandfather' },
  'da': { hi: 'पानी', en: 'water' },
  'dak': { hi: 'पानी', en: 'water' },
  'daru': { hi: 'पेड़', en: 'tree' },
  'dare': { hi: 'पेड़', en: 'tree' },
  'singi': { hi: 'सूरज', en: 'sun' },
  'chandu': { hi: 'चाँद', en: 'moon' },
  'baha': { hi: 'फूल', en: 'flower' },
  'oe': { hi: 'चिड़िया', en: 'bird' },
  'uli': { hi: 'आम', en: 'mango' },
  'ul': { hi: 'आम', en: 'mango' },
  'kadal': { hi: 'केला', en: 'banana' },
  'kaira': { hi: 'केला', en: 'banana' },
  'seb': { hi: 'सेब', en: 'apple' },
  'gundi': { hi: 'गाय', en: 'cow' },
  'gai': { hi: 'गाय', en: 'cow' },
  'merom': { hi: 'बकरी', en: 'goat' },
  'seta': { hi: 'कुत्ता', en: 'dog' },
  'sim': { hi: 'मुर्गी', en: 'hen' },
  'haku': { hi: 'मछली', en: 'fish' },
  'med': { hi: 'आँख', en: 'eye' },
  'lutur': { hi: 'कान', en: 'ear' },
  'mu': { hi: 'नाक', en: 'nose' },
  'ti': { hi: 'हाथ', en: 'hand' },
  'kata': { hi: 'पैर', en: 'foot' },
  'janga': { hi: 'पैर', en: 'foot' },
  'data': { hi: 'दाँत', en: 'tooth' },
  'ara': { hi: 'लाल', en: 'red' },
  'arak': { hi: 'लाल', en: 'red' },
  'lil': { hi: 'नीला', en: 'blue' },
  'sasang': { hi: 'पीला', en: 'yellow' },
  'hariyar': { hi: 'हरा', en: 'green' },
  'pundi': { hi: 'सफ़ेद', en: 'white' },
  'hende': { hi: 'काला', en: 'black' },
  'miyad': { hi: 'एक', en: 'one' },
  'bariya': { hi: 'दो', en: 'two' },
  'apiya': { hi: 'तीन', en: 'three' },
  'upuniya': { hi: 'चार', en: 'four' },
  'moya': { hi: 'पाँच', en: 'five' },
  'turuiya': { hi: 'छह', en: 'six' },
  'aiya': { hi: 'सात', en: 'seven' },
  'iriliya': { hi: 'आठ', en: 'eight' },
  'areya': { hi: 'नौ', en: 'nine' },
  'geleya': { hi: 'दस', en: 'ten' },
  'aro': { hi: 'फिर से', en: 'again' },
  'arhon': { hi: 'फिर से', en: 'again' },
  'bai': { hi: 'धीरे', en: 'slowly' },
  'menet': { hi: 'मतलब', en: 'meaning' },
  'bugin': { hi: 'अच्छा', en: 'good' },
  'bes': { hi: 'अच्छा', en: 'good' },
  'adi': { hi: 'बहुत', en: 'very' },
  'kuli': { hi: 'सवाल', en: 'question' },
  'kukli': { hi: 'सवाल', en: 'question' },
  'tela': { hi: 'जवाब', en: 'answer' },
  'hiju': { hi: 'आना', en: 'come' },
  'dub': { hi: 'बैठना', en: 'sit' },
  'me': { hi: 'कृपया', en: 'please' },
  'te': { hi: 'से', en: 'with' },
  're': { hi: 'में', en: 'in' },
  'ko': { hi: 'सब', en: 'all' },
  'do': { hi: 'तो', en: 'so' },
  'nutum': { hi: 'नाम', en: 'name' },
  'sibil': { hi: 'मीठा', en: 'sweet' },
  'herem': { hi: 'मीठा', en: 'sweet' },
  'toa': { hi: 'दूध', en: 'milk' },
  'towa': { hi: 'दूध', en: 'milk' },
  'sakam': { hi: 'पत्ता', en: 'leaf' },
  'serma': { hi: 'आसमान', en: 'sky' },
  'ganda': { hi: 'उँगली', en: 'finger' },
  'katub': { hi: 'उँगली', en: 'finger' },
  'dola': { hi: 'चलो', en: 'let us' },
  'dela': { hi: 'चलो', en: 'let us' },
}

function lookupTribalToken(rawKey: string): { hi: string; en: string } | null {
  if (!rawKey) return null
  if (TRIBAL_WORD_TO_HI_EN[rawKey]) return TRIBAL_WORD_TO_HI_EN[rawKey]
  // Strip common Ho / Mundari / Santhali suffixes (-a, -me, -te, -re, -ko, -ing, -kena, -tana, -kana)
  const stems = [
    rawKey.replace(/(tana|kana|kena|aka|ing|me|te|re|ko|na|ya|a)$/, ''),
    rawKey.replace(/[aeiou]+$/, ''),
  ]
  for (const s of stems) {
    if (s.length >= 2 && TRIBAL_WORD_TO_HI_EN[s]) return TRIBAL_WORD_TO_HI_EN[s]
  }
  return null
}

function translateTribalTokens(clean: string): { hi: string; en: string } {
  const rawWords = clean.split(/\s+/).filter(Boolean)
  const hiParts: string[] = []
  const enParts: string[] = []

  for (const origTok of rawWords) {
    const cleanOrig = origTok.replace(/[।?.!,]/g, '').trim()
    const lowerOrig = cleanOrig.toLowerCase()

    // 1. Direct match against BUILTIN_LEXICON native or alt script
    const lexHit = BUILTIN_LEXICON.find(
      (w) =>
        w.sat.native === cleanOrig ||
        w.hoc.native === cleanOrig ||
        w.unr.native === cleanOrig ||
        w.sat.alt.toLowerCase() === lowerOrig ||
        w.hoc.alt.toLowerCase() === lowerOrig ||
        w.unr.alt.toLowerCase() === lowerOrig,
    )
    if (lexHit) {
      hiParts.push(lexHit.hi.replace(/[।?.!]/g, ''))
      enParts.push(lexHit.en.replace(/[?.!]/g, ''))
      continue
    }

    // 2. Phonetic/stem lookup in TRIBAL_WORD_TO_HI_EN
    const phonetic = tribalScriptToReadable(cleanOrig)
    const key = phonetic.toLowerCase().replace(/[^a-z]/g, '')
    const hit = lookupTribalToken(key)
    if (hit) {
      hiParts.push(hit.hi)
      enParts.push(hit.en)
    } else if (cleanOrig) {
      hiParts.push(phonetic || cleanOrig)
      enParts.push(phonetic || cleanOrig)
    }
  }

  return {
    hi: hiParts.join(' ').trim() || tribalScriptToReadable(clean),
    en: enParts.join(' ').trim() || tribalScriptToReadable(clean),
  }
}

const EN_TO_HI_FULL: Record<string, string> = {
  yes: '\u0939\u093E\u0901',
  no: '\u0928\u0939\u0940\u0902',
  not: '\u0928\u0939\u0940\u0902',
  good: '\u0905\u091A\u094D\u091B\u093E',
  very: '\u092C\u0939\u0941\u0924',
  well: '\u0905\u091A\u094D\u091B\u0940 \u0924\u0930\u0939',
  done: '\u0915\u093F\u092F\u093E',
  try: '\u0915\u094B\u0936\u093F\u0936 \u0915\u0930\u094B',
  again: '\u092B\u093F\u0930 \u0938\u0947',
  listen: '\u0938\u0941\u0928\u094B',
  carefully: '\u0927\u094D\u092F\u093E\u0928 \u0938\u0947',
  speak: '\u092C\u094B\u0932\u094B',
  say: '\u092C\u094B\u0932\u094B',
  repeat: '\u0926\u094B\u0939\u0930\u093E\u0913',
  after: '\u0915\u0947 \u092C\u093E\u0926',
  with: '\u0915\u0947 \u0938\u093E\u0925',
  me: '\u092E\u0947\u0930\u0947',
  my: '\u092E\u0947\u0930\u093E',
  i: '\u092E\u0948\u0902',
  we: '\u0939\u092E',
  you: '\u0924\u0941\u092E',
  your: '\u0905\u092A\u0928\u0940',
  read: '\u092A\u0922\u093C\u094B',
  write: '\u0932\u093F\u0916\u094B',
  look: '\u0926\u0947\u0916\u094B',
  see: '\u0926\u0947\u0916\u094B',
  watch: '\u0926\u0947\u0916\u094B',
  at: '\u092A\u0930',
  on: '\u092A\u0930',
  in: '\u092E\u0947\u0902',
  to: '\u0915\u094B',
  for: '\u0915\u0947 \u0932\u093F\u090F',
  of: '\u0915\u093E',
  from: '\u0938\u0947',
  the: '',
  a: '\u090F\u0915',
  an: '\u090F\u0915',
  this: '\u092F\u0939',
  that: '\u0935\u0939',
  it: '\u0907\u0938\u0947',
  is: '\u0939\u0948',
  am: '\u0939\u0942\u0901',
  are: '\u0939\u0948\u0902',
  was: '\u0925\u093E',
  will: '\u0917\u093E',
  can: '\u0938\u0915\u0924\u0947 \u0939\u094B',
  do: '\u0915\u0930\u094B',
  dont: '\u092E\u0924',
  lesson: '\u092A\u093E\u0920',
  chapter: '\u092A\u093E\u0920',
  word: '\u0936\u092C\u094D\u0926',
  words: '\u0936\u092C\u094D\u0926',
  meaning: '\u092E\u0924\u0932\u092C',
  means: '\u0915\u093E \u092E\u0924\u0932\u092C \u0939\u0948',
  question: '\u0938\u0935\u093E\u0932',
  answer: '\u091C\u0935\u093E\u092C',
  number: '\u0938\u0902\u0916\u094D\u092F\u093E',
  numbers: '\u0938\u0902\u0916\u094D\u092F\u093E\u090F\u0901',
  count: '\u0917\u093F\u0928\u094B',
  fingers: '\u0909\u0902\u0917\u0932\u093F\u092F\u093E\u0901',
  hand: '\u0939\u093E\u0925',
  hands: '\u0939\u093E\u0925',
  explain: '\u0938\u092E\u091D\u093E\u0924\u0940 \u0939\u0942\u0901',
  tell: '\u092C\u0924\u093E\u0924\u0940 \u0939\u0942\u0901',
  show: '\u0926\u093F\u0916\u093E\u0913',
  come: '\u0906\u0913',
  here: '\u092F\u0939\u093E\u0901',
  there: '\u0935\u0939\u093E\u0901',
  sit: '\u092C\u0948\u0920\u094B',
  stand: '\u0916\u0921\u093C\u0947 \u0939\u094B \u091C\u093E\u0913',
  open: '\u0916\u094B\u0932\u094B',
  close: '\u092C\u0902\u0926 \u0915\u0930\u094B',
  book: '\u0915\u093F\u0924\u093E\u092C',
  notebook: '\u0915\u0949\u092A\u0940',
  page: '\u092A\u0928\u094D\u0928\u093E',
  board: '\u092C\u094B\u0930\u094D\u0921',
  class: '\u0915\u0915\u094D\u0937\u093E',
  student: '\u0935\u093F\u0926\u094D\u092F\u093E\u0930\u094D\u0925\u0940',
  child: '\u092C\u091A\u094D\u091A\u093E',
  children: '\u092C\u091A\u094D\u091A\u094B\u0902',
  now: '\u0905\u092D\u0940',
  later: '\u092C\u093E\u0926 \u092E\u0947\u0902',
  today: '\u0906\u091C',
  tomorrow: '\u0915\u0932',
  please: '\u0915\u0943\u092A\u092F\u093E',
  understand: '\u0938\u092E\u091D\u094B',
  understood: '\u0938\u092E\u091D \u0917\u090F',
  and: '\u0914\u0930',
  or: '\u092F\u093E',
  but: '\u0932\u0947\u0915\u093F\u0928',
  so: '\u0907\u0938\u0932\u093F\u090F',
  because: '\u0915\u094D\u092F\u094B\u0902\u0915\u093F',
  what: '\u0915\u094D\u092F\u093E',
  how: '\u0915\u0948\u0938\u0947',
  why: '\u0915\u094D\u092F\u094B\u0902',
  where: '\u0915\u0939\u093E\u0901',
  when: '\u0915\u092C',
  who: '\u0915\u094C\u0928',
  which: '\u0915\u094C\u0928 \u0938\u093E',
  ok: '\u0920\u0940\u0915 \u0939\u0948',
  okay: '\u0920\u0940\u0915 \u0939\u0948',
  right: '\u0938\u0939\u0940',
  correct: '\u0938\u0939\u0940',
  wrong: '\u0917\u0932\u0924',
  slowly: '\u0927\u0940\u0930\u0947',
  fast: '\u091C\u0932\u094D\u0926\u0940',
  loudly: '\u091C\u093C\u094B\u0930 \u0938\u0947',
  quiet: '\u0936\u093E\u0902\u0924',
  name: '\u0928\u093E\u092E',
  water: '\u092A\u093E\u0928\u0940',
  tree: '\u092A\u0947\u0921\u093C',
  mango: '\u0906\u092E',
  apple: '\u0938\u0947\u092C',
  banana: '\u0915\u0947\u0932\u093E',
  one: '\u090F\u0915',
  two: '\u0926\u094B',
  three: '\u0924\u0940\u0928',
  four: '\u091A\u093E\u0930',
  five: '\u092A\u093E\u0901\u091A',
  six: '\u091B\u0939',
  seven: '\u0938\u093E\u0924',
  eight: '\u0906\u0920',
  nine: '\u0928\u094C',
  ten: '\u0926\u0938',
}

function convertEnglishReplyToPureHindi(enText: string): string {
  const clean = enText.trim()
  const lower = clean.toLowerCase().replace(/[?.!,]/g, '').trim()
  if (lower === 'i will explain it again' || lower === 'i will explain again') {
    return '\u092E\u0948\u0902 \u092B\u093F\u0930 \u0938\u0947 \u0938\u092E\u091D\u093E\u0924\u0940 \u0939\u0942\u0901\u0964'
  }
  if (lower === 'listen carefully') return '\u0927\u094D\u092F\u093E\u0928 \u0938\u0947 \u0938\u0941\u0928\u094B\u0964'
  if (lower === 'listen again') return '\u092B\u093F\u0930 \u0938\u0947 \u0938\u0941\u0928\u094B\u0964'
  if (lower === 'speak with me') return '\u092E\u0947\u0930\u0947 \u0938\u093E\u0925 \u092C\u094B\u0932\u094B\u0964'
  if (lower === 'very good question') return '\u092C\u0939\u0941\u0924 \u0905\u091A\u094D\u091B\u093E \u0938\u0935\u093E\u0932 \u0939\u0948\u0964'
  if (lower === 'good job' || lower === 'well done') return '\u092C\u0939\u0941\u0924 \u0905\u091A\u094D\u091B\u093E \u0915\u093F\u092F\u093E\u0964'
  if (lower === 'open your book') return '\u0905\u092A\u0928\u0940 \u0915\u093F\u0924\u093E\u092C \u0916\u094B\u0932\u094B\u0964'
  if (lower === 'look at the board') return '\u092C\u094B\u0930\u094D\u0921 \u092A\u0930 \u0926\u0947\u0916\u094B\u0964'
  if (lower === 'try again') return '\u092B\u093F\u0930 \u0938\u0947 \u0915\u094B\u0936\u093F\u0936 \u0915\u0930\u094B\u0964'

  const lexExact = BUILTIN_LEXICON.find((w) => w.en.toLowerCase().replace(/[?.!]/g, '') === lower)
  if (lexExact) return lexExact.hi

  const words = clean
    .replace(/[?.!,]/g, '')
    .split(/\s+/)
    .map((w) => {
      const k = w.toLowerCase().replace(/'/g, '')
      if (k in EN_TO_HI_FULL) return EN_TO_HI_FULL[k]
      const lexWord = BUILTIN_LEXICON.find((lw) => lw.en.toLowerCase().replace(/[?.!]/g, '') === k)
      if (lexWord) return lexWord.hi
      return w
    })
    .filter(Boolean)

  return words.length ? `${words.join(' ')}\u0964` : clean
}

const toTribalLang = (l: LangCode, fallback: TribalLang): TribalLang =>
  l === 'sat' || l === 'hoc' || l === 'unr' ? l : fallback

export async function convertTribalTextToHiEn(
  rawText: string,
  hintLang: TribalLang,
): Promise<{ hi: string; en: string }> {
  const clean = rawText.trim()
  const lower = clean.toLowerCase()
  const matched = COMMON_DOUBT_PHRASES.find((p) => p.patterns.some((pat) => lower.includes(pat.toLowerCase())))
  if (matched) return { hi: matched.hi, en: matched.en }

  const det = detectLang(clean)
  const sourceLang: LangCode =
    det.lang === 'sat' || det.lang === 'hoc' || det.lang === 'unr'
      ? det.lang
      : det.lang === 'en'
        ? 'en'
        : det.lang === 'hi'
          ? 'hi'
          : hintLang

  if (sourceLang === 'en') {
    const hiFull = convertEnglishReplyToPureHindi(clean)
    return { hi: hiFull, en: clean }
  }
  if (sourceLang === 'hi') {
    const trEn = await translator.translate(clean, 'hi', 'en')
    return { hi: clean, en: trEn.native || hindiToEnglish(clean) }
  }

  const trHi = await translator.translate(clean, sourceLang, 'hi')
  if (trHi.native && trHi.native !== clean && detectLang(trHi.native).lang === 'hi') {
    const trEn = await translator.translate(trHi.native, 'hi', 'en')
    const enOut = trEn.native && trEn.native !== trHi.native ? trEn.native : hindiToEnglish(trHi.native)
    return { hi: trHi.native, en: enOut }
  }

  const tokenResult = translateTribalTokens(clean)
  return {
    hi: tokenResult.hi,
    en: tokenResult.en,
  }
}

export async function askDoubt(
  user: User,
  cls: ClassRoom,
  input: { cardId?: string; text?: string; audio?: Blob; lang?: LangCode },
) {
  const chosenLang: LangCode = input.lang ?? cls.lang
  const storedTribal = toTribalLang(chosenLang, cls.lang)
  const card = DOUBT_CARDS.find((c) => c.id === input.cardId)
  let hi = card?.hi
  let en = card?.en
  const rawText = input.text?.trim()
  const nativeText = card ? card[chosenLang] : rawText
  if (!hi && rawText) {
    const converted = await convertTribalTextToHiEn(rawText, storedTribal)
    hi = converted.hi
    en = converted.en
  }
  const doubt: Doubt = {
    id: uid(),
    studentId: user.id,
    classId: cls.id,
    lang: storedTribal,
    at: Date.now(),
    status: 'new',
    cardId: input.cardId,
    rawText,
    hi,
    en,
    audio: input.audio,
  }
  await save('doubts', doubt.id, doubt)
  post({ type: 'doubt', classId: cls.id, doubtId: doubt.id })
  return { doubt, nativeText }
}

export async function translateTeacherReply(replyText: string, targetLang: LangCode): Promise<string> {
  const clean = replyText.trim()
  if (!clean) return ''
  const det = detectLang(clean)
  let hiPivot = clean
  if (det.lang === 'en') {
    const localHi = convertEnglishReplyToPureHindi(clean)
    const trEnToHi = await translator.translate(clean, 'en', 'hi')
    const remoteHasLatin = /[a-zA-Z]/.test(trEnToHi.native || '')
    hiPivot = trEnToHi.native && trEnToHi.native !== clean && !remoteHasLatin ? trEnToHi.native : localHi
  }
  if (targetLang === 'hi') return hiPivot
  if (targetLang === 'en') {
    if (det.lang === 'en') return clean
    const trEn = await translator.translate(hiPivot, 'hi', 'en')
    return trEn.native && trEn.native !== hiPivot ? trEn.native : hindiToEnglish(hiPivot)
  }
  const trTribal = await translator.translate(hiPivot, 'hi', targetLang)
  return trTribal.native || trTribal.alt || hiPivot
}

export async function replyToDoubt(doubt: Doubt, replyInput: string, responseLang?: LangCode) {
  const raw = replyInput.trim()
  const chosenLang: LangCode = responseLang ?? detectLang(raw).lang
  const finalReplyText = await translateTeacherReply(raw, chosenLang)
  const replyTr = await translator.translate(finalReplyText, chosenLang, doubt.lang)
  const updated: Doubt = {
    ...doubt,
    status: 'answered',
    replyLang: chosenLang,
    replyText: finalReplyText,
    replyHi: finalReplyText,
    replyTr: {
      ...replyTr,
      from: chosenLang,
      to: chosenLang,
      sourceText: raw,
      native: finalReplyText,
      alt: chosenLang === 'en' ? finalReplyText : hindiToEnglish(finalReplyText),
      available: true,
      verified: true,
    },
    replyAt: Date.now(),
    heard: false,
  }
  await save('doubts', doubt.id, updated)
  post({ type: 'reply', classId: doubt.classId, studentId: doubt.studentId, doubtId: doubt.id })
  return updated
}