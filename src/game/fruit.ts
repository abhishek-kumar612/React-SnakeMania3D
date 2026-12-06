export const fruits = ['apple', 'watermelon', 'mango', 'pineapple'] as const
export type Fruit = typeof fruits[number]
export type FoodKind = Fruit | 'gold'

export function pickFruit(roll: number, previous?: Fruit): Fruit {
  const options = previous ? fruits.filter(fruit => fruit !== previous) : fruits
  return options[Math.floor(roll * options.length)]
}
