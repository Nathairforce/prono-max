// Correspondance entre les noms d'équipes de football-data.org (en anglais) et les noms français de l'appli.
// Chaque nom français a une liste de mots-clés : le premier qui apparaît dans le nom anglais gagne.
// L'ordre compte : les noms les plus précis sont en premier.
export const ALIASES = [
  ['Paris FC', ['paris fc']],
  ['PSG', ['paris saint germain', 'psg']],
  ['Marseille', ['marseille']], ['Lyon', ['lyonnais', 'lyon']], ['Lille', ['lille']], ['Monaco', ['monaco']],
  ['Rennes', ['rennais', 'rennes']], ['Lens', ['lens']], ['Nice', ['nice']], ['Brest', ['brest']],
  ['Toulouse', ['toulouse']], ['Lorient', ['lorient']], ['Auxerre', ['auxerre']], ['Angers', ['angers']],
  ['Le Havre', ['havre']], ['Le Mans', ['le mans']], ['Troyes', ['troyes']], ['Strasbourg', ['strasbourg']],
  ['Nantes', ['nantes']], ['Metz', ['metz']], ['Montpellier', ['montpellier']], ['Saint-Étienne', ['etienne']], ['Reims', ['reims']],
  ['Manchester City', ['manchester city', 'man city']], ['Manchester United', ['manchester united', 'man united']],
  ['Arsenal', ['arsenal']], ['Chelsea', ['chelsea']], ['Liverpool', ['liverpool']], ['Tottenham', ['tottenham']],
  ['Newcastle', ['newcastle']], ['Aston Villa', ['aston villa']], ['Brighton', ['brighton']], ['Brentford', ['brentford']],
  ['Bournemouth', ['bournemouth']], ['Fulham', ['fulham']], ['Everton', ['everton']], ['Crystal Palace', ['crystal palace']],
  ['Nottingham Forest', ['nottingham']], ['Sunderland', ['sunderland']], ['Leeds', ['leeds']], ['Coventry', ['coventry']],
  ['Hull City', ['hull']], ['Ipswich', ['ipswich']], ['West Ham', ['west ham']], ['Wolverhampton', ['wolverhampton', 'wolves']],
  ['Burnley', ['burnley']], ['Leicester', ['leicester']], ['Southampton', ['southampton']],
  ['Real Madrid', ['real madrid']], ['Atlético Madrid', ['atletico']], ['Barcelone', ['barcelona']], ['Betis', ['betis']],
  ['Real Sociedad', ['sociedad']], ['Athletic Bilbao', ['athletic']], ['Villarreal', ['villarreal']], ['Séville', ['sevilla']],
  ['Valence', ['valencia']], ['Espanyol', ['espanyol']], ['Osasuna', ['osasuna']], ['Rayo Vallecano', ['rayo']],
  ['Málaga', ['malaga']], ['Celta Vigo', ['celta']], ['Alavés', ['alaves']], ['Elche', ['elche']], ['Getafe', ['getafe']],
  ['Levante', ['levante']], ['Deportivo La Corogne', ['deportivo', 'coruna']], ['Racing Santander', ['santander']],
  ['Girona', ['girona']], ['Mallorca', ['mallorca']], ['Oviedo', ['oviedo']],
  ['Inter', ['internazionale', 'inter milan']], ['Milan AC', ['ac milan', 'milan']], ['Juventus', ['juventus']],
  ['Naples', ['napoli']], ['AS Rome', ['roma']], ['Lazio', ['lazio']], ['Atalanta', ['atalanta']], ['Fiorentina', ['fiorentina']],
  ['Bologne', ['bologna']], ['Côme', ['como']], ['Torino', ['torino']], ['Genoa', ['genoa']], ['Udinese', ['udinese']],
  ['Cagliari', ['cagliari']], ['Lecce', ['lecce']], ['Sassuolo', ['sassuolo']], ['Parme', ['parma']], ['Venise', ['venezia']],
  ['Monza', ['monza']], ['Frosinone', ['frosinone']], ['Verona', ['verona']], ['Empoli', ['empoli']], ['Pisa', ['pisa']], ['Cremonese', ['cremonese']],
  ['Bayern Munich', ['bayern']], ['Dortmund', ['dortmund']], ['Leverkusen', ['leverkusen']], ['RB Leipzig', ['leipzig']],
  ['Mönchengladbach', ['monchengladbach', 'gladbach']], ['Francfort', ['frankfurt']], ['Werder Brême', ['werder', 'bremen']],
  ['Fribourg', ['freiburg']], ['Mayence', ['mainz']], ['Cologne', ['koln', 'cologne']], ['Hambourg', ['hamburg']],
  ['Augsbourg', ['augsburg']], ['Hoffenheim', ['hoffenheim']], ['Stuttgart', ['stuttgart']], ['Union Berlin', ['union berlin']],
  ['Schalke 04', ['schalke']], ['Paderborn', ['paderborn']], ['Elversberg', ['elversberg']], ['Wolfsburg', ['wolfsburg']],
  ['Heidenheim', ['heidenheim']], ['St. Pauli', ['pauli']], ['Bochum', ['bochum']],
  ['Sporting CP', ['sporting clube de portugal', 'sporting cp']], ['Porto', ['porto']], ['Benfica', ['benfica']],
  ['Galatasaray', ['galatasaray']], ['Fenerbahçe', ['fenerbahce']], ['Club Bruges', ['brugge']], ['PSV Eindhoven', ['psv']],
  ['Feyenoord', ['feyenoord']], ['Ajax', ['ajax']], ['Slavia Prague', ['slavia']], ['Bodø/Glimt', ['bodo', 'glimt']],
  ['Shakhtar Donetsk', ['shakhtar']], ['LASK', ['lask']], ['Viking', ['viking']], ['AEK Athènes', ['aek']],
  ['Slovan Bratislava', ['slovan']], ['Sabah', ['sabah']], ['Salzbourg', ['salzburg']], ['Celtic', ['celtic']],
  ['Olympiakos', ['olympiakos', 'olympiacos']], ['Union Saint-Gilloise', ['gilloise']], ['Club Bruges', ['club brugge']],
];
export const norm = s => ' ' + String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ø/g, 'o').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
export function frName(team) {
  const cands = [team?.name, team?.shortName].filter(Boolean).map(norm);
  for (const [fr, kws] of ALIASES) for (const kw of kws) for (const c of cands) if (c.includes(' ' + kw + ' ')) return fr;
  return team?.shortName || team?.name || '?';
}
