import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildShoppingList } from '../src/shoppingList.js'
import { RECIPES } from '../src/recipes.js'

test('one recipe gives its ingredients', () => {
  const list = buildShoppingList(['salad'], RECIPES)
  assert.deepEqual(list.map((i) => i.name), ['lettuce', 'tomato'])
})

test('sorted by aisle, then name', () => {
  const list = buildShoppingList(['pancakes', 'salad'], RECIPES)
  assert.deepEqual(list.map((i) => i.aisle), ['produce', 'produce', 'dairy', 'dairy', 'pantry'])
})

test('an unknown recipe is skipped', () => {
  assert.deepEqual(buildShoppingList(['nope'], RECIPES), [])
})
