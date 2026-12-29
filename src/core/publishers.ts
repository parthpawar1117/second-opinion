export interface Publisher {
  id: string
  name: string
  /** Names and report titles that point to this publisher. Short capitals are matched exactly. */
  aliases: string[]
  /** Sites where the publisher speaks for itself. News sites, journals and press-release portals do not belong here. */
  domains: string[]
}

const p = (id: string, name: string, aliases: string[], domains: string[] = []): Publisher => ({ id, name, aliases: [name, ...aliases], domains })

/** Helps recognise one publisher under several names. Unlisted publishers are still read from the page text. */
export const PUBLISHERS: Publisher[] = [
  // India: government
  p('morth', 'Ministry of Road Transport and Highways', ['Ministry of Road Transport & Highways', 'Ministry of Road Transport', 'road transport ministry', 'MoRTH', 'MORTH', 'Road Accidents in India'], ['morth.nic.in', 'morth.gov.in']),
  p('ncrb', 'National Crime Records Bureau', ['NCRB', 'Crime in India'], ['ncrb.gov.in']),
  p('i4c', 'Indian Cyber Crime Coordination Centre', ['I4C', 'National Cyber Crime Reporting Portal', 'NCRP'], ['i4c.mha.gov.in', 'cybercrime.gov.in']),
  p('mca', 'Ministry of Corporate Affairs', ['MCA'], ['mca.gov.in']),
  p('dpiit', 'Department for Promotion of Industry and Internal Trade', ['DPIIT'], ['dpiit.gov.in']),
  p('cpcb', 'Central Pollution Control Board', ['CPCB'], ['cpcb.nic.in', 'cpcb.gov.in']),
  p('trai', 'Telecom Regulatory Authority of India', ['TRAI'], ['trai.gov.in']),
  p('ntca', 'National Tiger Conservation Authority', ['NTCA', 'All India Tiger Estimation'], ['ntca.gov.in']),
  p('npci', 'National Payments Corporation of India', ['NPCI'], ['npci.org.in']),
  p('mea', 'Ministry of External Affairs', ["India's Ministry of External Affairs", 'India’s Ministry of External Affairs'], ['mea.gov.in']),
  p('niti', 'NITI Aayog', [], ['niti.gov.in']),
  p('mospi', 'Ministry of Statistics and Programme Implementation', ['MoSPI', 'MOSPI', 'National Statistical Office', 'NSO', 'Periodic Labour Force Survey', 'PLFS', 'Time Use Survey'], ['mospi.gov.in']),
  p('nfhs', 'National Family Health Survey', ['NFHS', 'NFHS-4', 'NFHS-5', 'NFHS-6'], ['rchiips.org']),
  p('icmr', 'Indian Council of Medical Research', ['ICMR', 'ICMR-INDIAB', 'INDIAB'], ['icmr.gov.in', 'icmr.nic.in']),
  p('rbi', 'Reserve Bank of India', ['RBI'], ['rbi.org.in']),
  p('ciphet', 'Central Institute of Post-Harvest Engineering and Technology', ['Central Institute of Post Harvest Engineering and Technology', 'CIPHET'], ['ciphet.icar.gov.in']),
  // India: industry and research
  p('ey-ficci', 'EY and FICCI', ['FICCI-EY', 'FICCI EY', 'EY-FICCI', 'EY', 'E&Y', 'Ernst & Young'], ['ey.com']),
  p('india-skills', 'India Skills Report', ['Wheebox'], ['wheebox.com']),
  p('aspiring-minds', 'Aspiring Minds', ['National Employability Report'], ['aspiringminds.com']),
  p('nasscom', 'Nasscom', ['NASSCOM'], ['nasscom.in']),
  p('iamai', 'Internet and Mobile Association of India', ['IAMAI'], ['iamai.in']),
  p('tracxn', 'Tracxn', [], ['tracxn.com']),
  p('redseer', 'Redseer', ['RedSeer'], ['redseer.com']),
  p('localcircles', 'LocalCircles', [], ['localcircles.com']),
  p('icrier', 'Indian Council for Research on International Economic Relations', ['ICRIER', 'ICRIER-Prosus Centre'], ['icrier.org']),
  // International
  p('who', 'World Health Organization', ['World Health Organisation', 'WHO'], ['who.int']),
  p('wef', 'World Economic Forum', ['WEF', 'Future of Jobs'], ['weforum.org']),
  p('world-bank', 'World Bank', [], ['worldbank.org']),
  p('imf', 'International Monetary Fund', ['IMF'], ['imf.org']),
  p('ilo', 'International Labour Organization', ['International Labour Organisation', 'ILO'], ['ilo.org']),
  p('oecd', 'Organisation for Economic Co-operation and Development', ['OECD'], ['oecd.org']),
  p('unep', 'UN Environment Programme', ['United Nations Environment Programme', 'UNEP', 'Food Waste Index'], ['unep.org']),
  p('undp', 'United Nations Development Programme', ['UN Development Programme', 'UNDP'], ['undp.org']),
  p('fao', 'Food and Agriculture Organization', ['Food and Agriculture Organisation', 'FAO'], ['fao.org']),
  p('unicef', 'UNICEF', [], ['unicef.org']),
  p('unesco', 'UNESCO', [], ['unesco.org']),
  p('itu', 'International Telecommunication Union', ['ITU'], ['itu.int']),
  p('iea', 'International Energy Agency', ['IEA'], ['iea.org']),
  p('idf', 'International Diabetes Federation', ['IDF', 'IDF Diabetes Atlas'], ['idf.org', 'diabetesatlas.org']),
  p('ihme', 'Institute for Health Metrics and Evaluation', ['IHME', 'Global Burden of Disease', 'GBD'], ['healthdata.org']),
  p('soga', 'State of Global Air', ['Health Effects Institute'], ['stateofglobalair.org', 'healtheffects.org']),
  p('lancet-countdown', 'Lancet Countdown', [], ['lancetcountdown.org']),
  p('wgc', 'World Gold Council', ['WGC'], ['gold.org']),
  p('iarc', 'International Agency for Research on Cancer', ['IARC'], ['iarc.who.int', 'iarc.fr']),
  p('gallup', 'Gallup', [], ['gallup.com']),
  p('pew', 'Pew Research Center', ['Pew Research'], ['pewresearch.org']),
  p('mckinsey', 'McKinsey', ['McKinsey & Company', 'McKinsey Global Institute'], ['mckinsey.com']),
  p('goldman', 'Goldman Sachs', [], ['goldmansachs.com']),
  p('deloitte', 'Deloitte', [], ['deloitte.com']),
  p('idc', 'International Data Corporation', ['IDC'], ['idc.com']),
  p('counterpoint', 'Counterpoint Research', ['Counterpoint'], ['counterpointresearch.com']),
  p('bls', 'US Bureau of Labor Statistics', ['Bureau of Labor Statistics', 'BLS'], ['bls.gov']),
  p('cdc', 'Centers for Disease Control and Prevention', ['CDC'], ['cdc.gov']),
  p('openai', 'OpenAI', [], ['openai.com']),
  p('google', 'Google', [], ['blog.google', 'ai.google']),
  p('oura', 'Oura', [], ['ouraring.com']),
]

export function publisherOfSite(url: string): Publisher | null {
  const host = new URL(url).hostname.toLowerCase()
  let best: { publisher: Publisher; length: number } | null = null
  for (const publisher of PUBLISHERS)
    for (const domain of publisher.domains)
      if ((host === domain || host.endsWith(`.${domain}`)) && domain.length > (best?.length ?? 0)) best = { publisher, length: domain.length }
  return best?.publisher ?? null
}
