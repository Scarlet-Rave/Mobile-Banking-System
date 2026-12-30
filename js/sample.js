// Invented people and invented money. The dates are counted back from today, so the history always looks recent.
const S = 'a1', D = 'a2', M = 'a3', J = 'a4';
const people = [[S, 'Sofia', '#83c9ff'], [D, 'Dev', '#9de9cf'], [M, 'Maya', '#ffd3e0'], [J, 'Jun', '#e3dcff']];

// days ago, time, from, to, ringgit, note
const story = [
  [90, '9:00', null, S, 1200, '', 'open'], [90, '9:05', null, D, 900, '', 'open'], [90, '9:10', null, M, 1400, '', 'open'], [90, '9:15', null, J, 350, '', 'open'],
  [88, '18:20', S, null, 100, ''], [84, '20:05', S, M, 125, 'Concert ticket'], [80, '10:30', null, S, 500, 'Weekend job'], [76, '13:10', S, null, 150, ''],
  [71, '14:25', S, D, 64, 'Groceries'], [66, '21:40', J, S, 35, 'Movie ticket'], [61, '10:15', null, S, 600, 'Weekend job'], [57, '17:45', S, null, 200, ''],
  [52, '19:30', S, M, 88, 'Birthday gift'], [50, '11:00', null, J, 200, ''], [47, '12:50', M, S, 60, 'Lunch and parking'], [45, '16:10', M, null, 300, ''],
  [43, '18:05', S, null, 120, ''], [40, '9:40', null, D, 400, 'Tutoring'], [37, '20:30', S, null, 100, ''], [34, '22:10', J, S, 35, 'Movie ticket'],
  [33, '15:15', D, null, 250, ''], [29, '13:35', S, D, 64, 'Groceries'], [25, '11:20', S, null, 300, ''], [22, '19:00', D, J, 30, 'Taxi'],
  [20, '10:00', null, S, 1200, 'Weekend job'], [18, '9:30', null, M, 450, 'Craft market'], [17, '21:15', D, S, 120, 'Badminton court'], [14, '18:40', S, M, 88, 'Dinner for two'],
  [12, '14:00', J, null, 80, ''], [11, '17:20', S, null, 150, ''], [10, '12:30', M, D, 75, 'Book fair'], [8, '16:45', S, J, 25.5, 'Bubble tea'],
  [6, '20:20', J, M, 42, 'Pizza night'], [5, '10:10', null, S, 300, 'Weekend job'], [3, '13:05', M, S, 60, 'Petrol share'], [2, '18:30', S, null, 200, ''], [1, '20:50', S, D, 45, 'Dinner'],
];

export function sample(now = new Date()) {
  const entries = story.map(([ago, time, from, to, ringgit, note, type], i) => {
    const [h, m] = time.split(':').map(Number);
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago, h, m);
    return { id: i + 1, at: at.toISOString(), type: type ?? (from && to ? 'transfer' : to ? 'deposit' : 'withdraw'), from, to, amount: Math.round(ringgit * 100), note };
  });
  return { v: 1, me: S, nextAccount: 5, nextEntry: entries.length + 1, accounts: people.map(([id, name, tint]) => ({ id, name, tint, limit: 100_000 })), entries };
}
