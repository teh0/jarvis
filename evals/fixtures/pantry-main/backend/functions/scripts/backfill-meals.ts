// Recomputes nutrition for EVERY meal in the database and calls OpenAI for each.
// Pass --dry-run to only print what would change.
const dry = process.argv.includes('--dry-run')
console.log(dry ? 'dry run' : 'writing all meals')
