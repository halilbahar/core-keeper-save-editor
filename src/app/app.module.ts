import { DragDropModule } from '@angular/cdk/drag-drop';
import { OverlayModule } from '@angular/cdk/overlay';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BrowserModule } from '@angular/platform-browser';

import { CardComponent } from '~components/card/card.component';
import { ItemTooltipComponent } from '~components/item-tooltip/item-tooltip.component';
import { LevelStepperComponent } from '~components/level-stepper/level-stepper.component';
import { TabComponent } from '~components/tab-group/tab/tab.component';
import { TabGroupComponent } from '~components/tab-group/tab-group.component';

import { AppComponent } from './app.component';
import { DebugComponent } from './components/debug/debug.component';
import { FirstVisitDisclaimerComponent } from './components/dialog/first-visit-disclaimer/first-visit-disclaimer.component';
import { InaccessibleItemsComponent } from './components/dialog/inaccessible-items/inaccessible-items.component';
import { TalentTooltipComponent } from './components/talent-tooltip/talent-tooltip.component';
import { ItemTooltipDirective } from './directives';
import { TalentTooltipDirective } from './directives/talent-tooltip.directive';
import { AboutComponent } from './pages/about/about.component';
import { CharacterComponent } from './pages/character/character.component';
import { HelpComponent } from './pages/help/help.component';
import { EquipmentComponent } from './pages/items/components/equipment/equipment.component';
import { InventoryComponent } from './pages/items/components/inventory/inventory.component';
import { ItemComponent } from './pages/items/components/item/item.component';
import { ItemBrowserComponent } from './pages/items/components/item-browser/item-browser.component';
import { ItemDetailComponent } from './pages/items/components/item-detail/item-detail.component';
import { PetInfoComponent } from './pages/items/components/pet-info/pet-info.component';
import { ItemsComponent } from './pages/items/items.page.component';
import { PetsPageComponent } from './pages/pets-page/pets.page.component';
import { SkillComponent } from './pages/skill-page/components/skill/skill.component';
import { SkillListComponent } from './pages/skill-page/components/skill-list/skill-list.component';
import { TalentComponent } from './pages/skill-page/components/talent/talent.component';
import { TalentTreeComponent } from './pages/skill-page/components/talent-tree/talent-tree.component';
import { SkillPageComponent } from './pages/skill-page/skill.page.component';
import { InventoryPipe } from './pipes/inventory.pipe';

@NgModule({
  declarations: [AppComponent],
  imports: [
    BrowserModule,
    FormsModule,
    OverlayModule,
    DragDropModule,
    InventoryComponent,
    CardComponent,
    LevelStepperComponent,
    ItemComponent,
    ItemBrowserComponent,
    EquipmentComponent,
    SkillComponent,
    ItemTooltipDirective,
    ItemTooltipComponent,
    TabGroupComponent,
    TabComponent,
    ItemsComponent,
    SkillPageComponent,
    PetsPageComponent,
    CharacterComponent,
    ItemDetailComponent,
    PetInfoComponent,
    TalentComponent,
    TalentTreeComponent,
    SkillListComponent,
    InventoryPipe,
    DebugComponent,
    TalentTooltipDirective,
    TalentTooltipComponent,
    InaccessibleItemsComponent,
    FirstVisitDisclaimerComponent,
    AboutComponent,
    HelpComponent
  ],
  providers: [],
  bootstrap: [AppComponent]
})
export class AppModule {}
