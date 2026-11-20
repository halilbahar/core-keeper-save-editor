import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Card } from '~components/card/card';
import { ItemIcon } from '~pages/items/components/item/item-icon';
import {
  CharacterStore,
  ConditionCatalog,
  DialogRef,
  filterRecipes,
  recipeFor,
  FoodCatalog,
  FoodData,
  FoodIcons,
  FoodRecipe,
  FoodSort,
  FoodTier,
  sortRecipes
} from '~services';

import { DishIcon } from './dish-icon';

/** Slots of the inventory without a bag, toolbar included; the equipped bag adds its own. */
const BASE_INVENTORY_SLOTS = 30;
/** Largest stack of a dish the dialog adds. */
const MAX_AMOUNT = 999;
/** Best matches shown at first and added by each "Show more". */
const PAGE_SIZE = 12;
/** The second bar every dish fills; it is no effect worth filtering by. */
const FOOD_CONDITION = 8;
const INGREDIENT_TYPES = [
  { id: 1, name: 'Plant' },
  { id: 2, name: 'Fish' },
  { id: 3, name: 'Meat' }
];

/** "+{0:2} Melee Damage" -> "Melee Damage": the label without its value placeholder. */
export const effectName = (description: string): string =>
  description
    .replace(/[+-]?\{0:\d}%?/g, '')
    .replace(/\s+/g, ' ')
    .trim();

@Component({
  selector: 'app-cook-food',
  templateUrl: './cook-food.html',
  styles: `
    .selected {
      outline: 3px solid #f2df3a;
    }
    .icon-slot {
      display: inline-block;
      flex: none;
      width: 28px;
      height: 28px;
    }
    .icon-slot img {
      image-rendering: pixelated;
    }
    .label {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
      line-height: 1.1;
    }
    .tile-enter {
      animation: tile-in 120ms ease-out;
    }
    @keyframes tile-in {
      from {
        opacity: 0;
      }
    }
    button:disabled {
      opacity: 0.35;
    }
    @media (prefers-reduced-motion: reduce) {
      .tile-enter {
        animation: none;
      }
    }
  `,
  imports: [Card, FormsModule, ItemIcon, DishIcon]
})
export class CookFood {
  private dialogRef = inject(DialogRef);
  private characterStore = inject(CharacterStore);
  private conditionCatalog = inject(ConditionCatalog);
  private foodCatalog = inject(FoodCatalog);

  readonly data = signal<FoodData | undefined>(undefined);
  readonly tiers = ['Common', 'Rare', 'Epic'];
  readonly types = INGREDIENT_TYPES;
  readonly sorts: { id: FoodSort; name: string }[] = [
    { id: 'name', name: 'Name' },
    { id: 'value', name: 'Effect value' },
    { id: 'duration', name: 'Duration' }
  ];

  // Filters
  readonly text = signal('');
  readonly effectSearch = signal('');
  /** Chosen effects by label; one label can be several condition ids. */
  readonly chosenEffects = signal<string[]>([]);
  readonly ingredientSearch = signal('');
  readonly chosenTypes = signal<number[]>([]);
  readonly tier = signal<FoodTier>(0);
  readonly sort = signal<FoodSort>('value');
  /** The two ingredients of the dish; choosing a dish fills both, choosing both selects the dish. */
  readonly slots = signal<[number | undefined, number | undefined]>([undefined, undefined]);
  /** The slot whose ingredient is being chosen. */
  readonly picking = signal<0 | 1 | undefined>(undefined);

  // Result and selection
  readonly maxAmount = MAX_AMOUNT;
  readonly amount = signal(1);
  readonly message = signal('');
  private readonly limit = linkedSignal<unknown, number>({
    source: () => [this.text(), this.chosenEffects(), this.tier(), this.sort()],
    computation: () => PAGE_SIZE
  });

  /** Condition ids by effect label: the game has several ids that read the same. */
  private readonly effectIds = computed(() => {
    const ids = new Map<string, Set<number>>();
    for (const recipe of this.data()?.recipes ?? []) {
      for (const version of recipe.versions) {
        for (const { id } of version.conditions) {
          if (id === FOOD_CONDITION) {
            continue;
          }
          const name = this.effectName(id);
          ids.set(name, (ids.get(name) ?? new Set()).add(id));
        }
      }
    }
    return ids;
  });

  private readonly effectGroups = computed(() =>
    this.chosenEffects().map(name => [...(this.effectIds().get(name) ?? [])])
  );

  /** The names of the effects that can still be chosen. */
  readonly effectNames = computed(() =>
    this.effectOptions()
      .filter(e => e.possible)
      .map(e => e.name)
  );

  /** Every effect in a fixed order; the ones no matching dish has (and that are not chosen) are not possible. */
  readonly effectOptions = computed(() => {
    const search = this.effectSearch().trim().toLowerCase();
    const possible = new Set(this.chosenEffects());
    for (const recipe of this.results()) {
      for (const { id } of recipe.versions[this.tier()].conditions) {
        possible.add(this.effectName(id));
      }
    }
    return [...this.effectIds().keys()]
      .filter(name => name.toLowerCase().includes(search))
      .sort((a, b) => a.localeCompare(b))
      .map(name => ({ name, icon: this.effectIcon(name), possible: possible.has(name) }));
  });

  /** Ingredients that lead to a dish matching the filters, together with the ingredient in the other slot. */
  private readonly reachable = computed(() => {
    const picking = this.picking();
    const other = picking === undefined ? undefined : this.slots()[1 - picking];
    const ids = new Set<number>();
    for (const { primary, secondary } of this.results()) {
      if (other === undefined) {
        ids.add(primary).add(secondary);
      } else if (primary === other || secondary === other) {
        ids.add(primary === other ? secondary : primary);
      }
    }
    return ids;
  });

  readonly ingredientOptions = computed(() => {
    const search = this.ingredientSearch().trim().toLowerCase();
    const reachable = this.reachable();
    return Object.entries(this.data()?.ingredients ?? {})
      .map(([id, ingredient]) => ({ id: +id, ...ingredient, possible: reachable.has(+id) }))
      .filter(i => i.name.toLowerCase().includes(search))
      .filter(i => !this.chosenTypes().length || this.chosenTypes().includes(i.type))
      .sort((a, b) => a.type - b.type || a.name.localeCompare(b.name));
  });

  readonly results = computed(() => {
    const data = this.data();
    if (!data) {
      return [];
    }
    const tier = this.tier();
    const conditions = this.effectGroups();
    const filtered = filterRecipes(data, { text: this.text(), ingredients: [], conditions }, tier);
    return sortRecipes(filtered, this.sort(), tier, conditions.flat());
  });

  readonly shown = computed(() => this.results().slice(0, this.limit()));

  /** The dish of the two ingredients, whether or not it matches the filters. */
  readonly recipe = computed<FoodRecipe | undefined>(() => {
    const data = this.data();
    const [a, b] = this.slots();
    return data && a !== undefined && b !== undefined ? recipeFor(data, a, b) : undefined;
  });

  readonly version = computed(() => this.recipe()?.versions[this.tier()]);

  readonly details = computed(() => {
    const version = this.version();
    return version ? this.foodCatalog.describe(version.conditions) : [];
  });

  constructor() {
    const icons = inject(FoodIcons);
    this.foodCatalog.load().then(data => this.data.set(data));
    icons.load();
  }

  /** Up to two effects, to fit on a tile. */
  summary(recipe: FoodRecipe): string {
    const lines = this.foodCatalog.describe(recipe.versions[this.tier()].conditions);
    return lines.length > 2
      ? `${lines.slice(0, 2).join(', ')}, +${lines.length - 2}`
      : lines.join(', ');
  }

  ingredientName(id: number): string {
    return this.data()?.ingredients[id].name ?? '';
  }

  toggleEffect(name: string): void {
    this.chosenEffects.update(list =>
      list.includes(name) ? list.filter(e => e !== name) : [...list, name]
    );
  }

  toggleType(id: number): void {
    this.chosenTypes.update(list =>
      list.includes(id) ? list.filter(t => t !== id) : [...list, id]
    );
  }

  /** Opens the ingredient list of a slot; a second click closes it. */
  startPicking(slot: 0 | 1): void {
    this.picking.update(current => (current === slot ? undefined : slot));
    this.ingredientSearch.set('');
  }

  /** Puts an ingredient into the slot being picked, then moves on to the other slot if it is empty. */
  pick(id: number): void {
    const slot = this.picking();
    if (slot === undefined) {
      return;
    }
    const slots: [number | undefined, number | undefined] = [...this.slots()];
    slots[slot] = id;
    this.slots.set(slots);
    this.picking.set(slots[1 - slot] === undefined ? ((1 - slot) as 0 | 1) : undefined);
    this.ingredientSearch.set('');
    this.message.set('');
  }

  setTier(tier: number): void {
    this.tier.set(tier as FoodTier);
  }

  select(recipe: FoodRecipe): void {
    this.slots.set([recipe.primary, recipe.secondary]);
    this.picking.set(undefined);
    this.message.set('');
  }

  showMore(): void {
    this.limit.update(limit => limit + PAGE_SIZE);
  }

  clearFilters(): void {
    this.text.set('');
    this.chosenEffects.set([]);
    this.slots.set([undefined, undefined]);
    this.picking.set(undefined);
    this.chosenTypes.set([]);
    this.effectSearch.set('');
    this.ingredientSearch.set('');
  }

  /** Puts the selected dish into the first empty inventory slot. */
  add(): void {
    const recipe = this.recipe();
    const version = recipe?.versions[this.tier()];
    if (!recipe || !version) {
      return;
    }
    const inventory = this.characterStore.$character.value.inventory;
    const usable =
      BASE_INVENTORY_SLOTS + this.characterStore.getBagSize(this.characterStore.$bag.value);
    const slot = inventory.findIndex((s, i) => i < usable && s.objectID === 0);
    if (slot === -1) {
      this.message.set('The inventory is full.');
      return;
    }
    inventory[slot] = {
      objectID: version.objectID,
      amount: Math.min(MAX_AMOUNT, Math.max(1, Math.floor(this.amount()))),
      variation: recipe.variation,
      variationUpdateCount: 0
    };
    this.characterStore.resetInventoryAux(slot);
    this.characterStore.store();
    this.characterStore.notifyChanged();
    this.message.set(`Added ${version.name} to slot ${slot + 1}.`);
  }

  close(): void {
    this.dialogRef.close();
  }

  /** Status icon of an effect: the first of its condition ids that has one. */
  private effectIcon(name: string): string | undefined {
    const id = [...(this.effectIds().get(name) ?? [])].find(
      id => this.conditionCatalog.conditionLabels[id]?.hasIcon
    );
    return id === undefined ? undefined : `assets/conditions/${id}.png`;
  }

  /** The label of a condition id; ids that read the same are one effect. */
  effectName(id: number): string {
    return effectName(this.conditionCatalog.conditionLabels[id]?.description ?? `Effect ${id}`);
  }
}
