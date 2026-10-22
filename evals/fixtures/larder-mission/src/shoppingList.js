const AISLES = ['produce', 'dairy', 'pantry']

/** The shopping list for a week plan: each ingredient once, sorted by aisle then name. */
export function buildShoppingList(weekPlan, recipes) {
  const items = new Map()
  for (const id of weekPlan) {
    const recipe = recipes[id]
    if (!recipe) continue
    for (const ing of recipe.ingredients) {
      items.set(ing.name, { ...ing })
    }
  }
  return [...items.values()].sort((a, b) => AISLES.indexOf(a.aisle) - AISLES.indexOf(b.aisle) || a.name.localeCompare(b.name))
}
