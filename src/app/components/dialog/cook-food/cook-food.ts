import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Card } from '~components/card/card';
import { FlipMove } from '~directives/flip-move';
import { ItemIcon } from '~pages/items/components/item/item-icon';
import {
  CharacterStore,
  ConditionCatalog,
  DialogRef,
  filterRecipes,
  FoodCatalog,
  FoodData,
  FoodIcons,
  FoodRecipe,
  FoodSort,
  FoodTier,
  sortRecipes
} from '~services';

import { DishIcon } from './dish-icon';

/** First slot of the inventory that is not part of the bag, and the number of them. */
const INVENTORY_SLOTS = 50;
/** Best matches shown at first and added by each "Show more". */
const PAGE_SIZE = 12;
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
      animation: tile-in 200ms ease-out;
    }
    .tile-leave {
      animation: tile-out 150ms ease-in forwards;
    }
    @keyframes tile-in {
      from {
        opacity: 0;
        transform: scale(0.85);
      }
    }
    @keyframes tile-out {
      to {
        opacity: 0;
        transform: scale(0.85);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .tile-enter,
      .tile-leave {
        animation: none;
      }
    }
  `,
  imports: [Card, FormsModule, ItemIcon, DishIcon, FlipMove]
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
  /** At most two chosen ingredients; a third one replaces the oldest. */
  readonly chosenIngredients = signal<number[]>([]);
  readonly chosenTypes = signal<number[]>([]);
  readonly tier = signal<FoodTier>(0);
  readonly sort = signal<FoodSort>('value');
  /** Wizard step: 1 choose effects or ingredients, 2 dishes. */
  readonly step = signal<1 | 2>(1);
  readonly steps = ['Choose', 'Dish'];
  /** How the dish is found: by the effects wanted, or by the ingredients at hand. */
  readonly mode = signal<'effects' | 'ingredients'>('effects');

  // Result and selection
  readonly amount = signal(1);
  readonly message = signal('');
  private readonly selectedVariation = signal<number | undefined>(undefined);
  private readonly limit = linkedSignal<unknown, number>({
    source: () => [
      this.text(),
      this.chosenEffects(),
      this.chosenIngredients(),
      this.mode(),
      this.tier(),
      this.sort()
    ],
    computation: () => PAGE_SIZE
  });

  /** Condition ids by effect label: the game has several ids that read the same. */
  private readonly effectIds = computed(() => {
    const ids = new Map<string, Set<number>>();
    for (const recipe of this.data()?.recipes ?? []) {
      for (const version of recipe.versions) {
        for (const { id } of version.conditions) {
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

  /** The names of `effectOptions`. */
  readonly effectNames = computed(() => this.effectOptions().map(e => e.name));

  /** Effects that can still be added: every one that some matching dish gives, plus the chosen ones. */
  readonly effectOptions = computed(() => {
    const search = this.effectSearch().trim().toLowerCase();
    const possible = new Set(this.chosenEffects());
    for (const recipe of this.results()) {
      for (const { id } of recipe.versions[this.tier()].conditions) {
        possible.add(this.effectName(id));
      }
    }
    return [...possible]
      .filter(name => name.toLowerCase().includes(search))
      .sort((a, b) => a.localeCompare(b))
      .map(name => ({ name, icon: this.effectIcon(name) }));
  });

  readonly ingredientOptions = computed(() => {
    const search = this.ingredientSearch().trim().toLowerCase();
    return Object.entries(this.data()?.ingredients ?? {})
      .map(([id, ingredient]) => ({ id: +id, ...ingredient }))
      .filter(i => i.name.toLowerCase().includes(search))
      .filter(i => !this.chosenTypes().length || this.chosenTypes().includes(i.type))
      .sort((a, b) => a.type - b.type || a.name.localeCompare(b.name));
  });

  readonly results = computed(() => {
    const data = this.data();
    if (!data || !this.mode()) {
      return [];
    }
    const tier = this.tier();
    const byIngredients = this.mode() === 'ingredients';
    const filtered = filterRecipes(
      data,
      {
        text: this.text(),
        ingredients: byIngredients ? this.chosenIngredients() : [],
        conditions: byIngredients ? [] : this.effectGroups()
      },
      tier
    );
    return sortRecipes(
      filtered,
      this.sort(),
      tier,
      byIngredients ? [] : this.effectGroups().flat()
    );
  });

  readonly shown = computed(() => this.results().slice(0, this.limit()));

  /** The selected dish; with two chosen ingredients the single matching dish selects itself. */
  readonly recipe = computed<FoodRecipe | undefined>(() => {
    const results = this.results();
    return (
      results.find(r => r.variation === this.selectedVariation()) ??
      (this.chosenIngredients().length === 2 && results.length === 1 ? results[0] : undefined)
    );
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

  toggleIngredient(id: number): void {
    this.chosenIngredients.update(list =>
      list.includes(id) ? list.filter(i => i !== id) : [...list, id].slice(-2)
    );
  }

  /** True when the choices so far give at least one dish. */
  readonly canContinue = computed(() => {
    const chosen = this.mode() === 'effects' ? this.chosenEffects() : this.chosenIngredients();
    return chosen.length > 0 && this.results().length > 0;
  });

  setMode(mode: 'effects' | 'ingredients'): void {
    this.mode.set(mode);
  }

  goTo(step: number): void {
    if (step === 2 && !this.canContinue()) {
      return;
    }
    this.step.set(step === 2 ? 2 : 1);
    if (step === 1) {
      this.text.set('');
    }
    this.message.set('');
  }

  setTier(tier: number): void {
    this.tier.set(tier as FoodTier);
  }

  select(recipe: FoodRecipe): void {
    this.selectedVariation.set(recipe.variation);
    this.message.set('');
  }

  showMore(): void {
    this.limit.update(limit => limit + PAGE_SIZE);
  }

  clearFilters(): void {
    this.text.set('');
    this.chosenEffects.set([]);
    this.chosenIngredients.set([]);
    this.chosenTypes.set([]);
    this.effectSearch.set('');
    this.ingredientSearch.set('');
  }

  /** Puts the selected dish into the first empty inventory slot. */
  add(recipe = this.recipe()): void {
    const version = recipe?.versions[this.tier()];
    if (!recipe || !version) {
      return;
    }
    const inventory = this.characterStore.$character.value.inventory;
    const slot = inventory.findIndex((s, i) => i < INVENTORY_SLOTS && s.objectID === 0);
    if (slot === -1) {
      this.message.set('The inventory is full.');
      return;
    }
    inventory[slot] = {
      objectID: version.objectID,
      amount: Math.max(1, Math.floor(this.amount())),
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
