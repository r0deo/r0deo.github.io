// Everything in this file is taken from Ali's CV, except the lantern notes,
// which are short, checkable facts about the world the site is set in.

// Each constellation is a discipline and each star a tool. [name, x, y] with x, y in -1..1.
export const CONSTELLATIONS = [
  { figure: 'The Lamp', field: '.NET backend', stars: [['C#', -0.05, 0.72], ['ASP.NET Core', 0.42, -0.02], ['.NET 6/8', -0.72, 0.02], ['Web API', 0.98, 0.34], ['Entity Framework Core', -0.36, -0.62], ['LINQ', 0.28, -0.6], ['WPF', -1, 0.42]], lines: [[4, 5], [4, 2], [2, 6], [6, 0], [2, 0], [0, 1], [1, 3], [1, 5]] },
  { figure: 'The Arch', field: 'Architecture and APIs', stars: [['Clean Architecture', 0, 0.82], ['CQRS', -0.62, 0.24], ['REST', 0.62, 0.24], ['Swagger / OpenAPI', -0.62, -0.72], ['JWT authentication', 0.62, -0.72]], lines: [[3, 1], [1, 0], [0, 2], [2, 4]] },
  { figure: 'The Cistern', field: 'Data and background jobs', stars: [['PostgreSQL', -0.72, 0], ['SQL Server', 0.72, 0], ['MongoDB', -0.3, 0.76], ['Redis', 0.34, 0.76], ['Hangfire', 0, -0.76]], lines: [[2, 3], [2, 0], [0, 4], [4, 1], [1, 3]] },
  { figure: 'The Scales', field: 'Testing and quality', stars: [['Unit testing', -0.72, 0.42], ['Integration testing', 0.74, 0.5], ['xUnit', -0.74, -0.34], ['Moq', 0.76, -0.2], ['Production debugging', 0, -0.76], ['Postman', 0, 0.74]], lines: [[0, 5], [5, 1], [0, 2], [1, 3], [5, 4]] },
  { figure: 'The Dhow', field: 'DevOps and tools', stars: [['Docker', 0.46, -0.6], ['GitLab CI/CD', 0.96, -0.08], ['Git', 0.02, 0.86], ['GitHub', 0.72, 0.3], ['Serilog', -0.46, -0.6], ['Visual Studio', -0.88, 0.02], ['VS Code', 0, -0.16]], lines: [[5, 4], [4, 0], [0, 1], [5, 6], [6, 1], [6, 2], [2, 3], [3, 6]] },
  { figure: 'The Caravan', field: 'Ways of working', stars: [['Jira', -0.92, -0.32], ['Agile / Scrum', -0.32, 0.36], ['Code reviews', 0.34, -0.02], ['Business stakeholders', 0.88, 0.42]], lines: [[0, 1], [1, 2], [2, 3]] },
  { figure: 'The Second Key', field: 'Other backends', stars: [['Python', -0.8, 0.42], ['Django', -0.3, -0.06], ['Node.js', 0.72, 0.1], ['Express.js', 0.5, -0.6]], lines: [[0, 1], [1, 2], [2, 3]] },
]

export const STRENGTHS = ['Systems thinking', 'Critical thinking', 'Analytical thinking', 'Problem solving', 'Innovation', 'Market research and validation', 'Business modelling', 'Financial analysis', 'Product thinking', 'Teamwork', 'Communication']

// What each hidden lantern says when it is lit. Keys are chapter-id + order in that scene.
export const NOTES = {
  'arrival-wake': 'Eight dark lanterns are hidden ahead. Press each one to light it.',
  'arrival-0': 'The leaning tower on the left is al-Hadba, the hunchback of Mosul. It leaned for centuries, was lost in 2017, and has been rebuilt.',
  'storyteller-0': 'Every pattern in this palace starts as one straight line, reflected eight ways by a few lines of code.',
  'storyteller-1': 'Al-Khwarizmi worked in Baghdad in the 800s. Say his name in Latin and you get “algorithm”.',
  'journey-0': 'Samarra’s spiral minaret went up around 850, upriver from Baghdad. You are flying past it.',
  'treasures-0': 'Aladdin came late to the Nights. A Syrian storyteller, Hanna Diyab, told the tale in Paris in 1709.',
  'treasures-1': 'Around 850, three brothers in Baghdad wrote the Book of Ingenious Devices: about a hundred machines, drawn and explained.',
  'observatory-0': 'Aldebaran, Altair, Vega: half the bright stars still answer to Arabic names.',
  'contact-0': '“And dawn overtook Shahrazad, and she fell silent.” Nearly every night ends with that line.',
}
