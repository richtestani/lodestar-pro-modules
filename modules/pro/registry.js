// ============================================================
// modules/pro/registry.js — merged into the base template's module
// registry automatically once this package is installed into
// modules/pro/ (see modules/registry.js in lodestar, which picks
// this up via import.meta.glob — nothing to wire up by hand).
// Same shape as the base registry: name → component.
// ============================================================
import ParallaxModule from './ParallaxModule.vue'
import ChartModule    from './ChartModule.vue'
import TourDatesModule from './TourDatesModule.vue'
import UntangleModule  from './UntangleModule.vue'
import ChartHeroModule from './ChartHeroModule.vue'
import AssessmentModule from './AssessmentModule.vue'
import PodcastModule    from './PodcastModule.vue'
import TitleCardModule  from './TitleCardModule.vue'
import TickerModule     from './TickerModule.vue'
import BillingBlockModule from './BillingBlockModule.vue'
import SupergraphicModule from './SupergraphicModule.vue'
import RibbonModule     from './RibbonModule.vue'
import LightGridModule  from './LightGridModule.vue'
import CircuitModule    from './CircuitModule.vue'
import TerminalModule   from './TerminalModule.vue'
import PavilionModule   from './PavilionModule.vue'
import BeamwayModule    from './BeamwayModule.vue'

export const proModuleRegistry = {
  parallax: ParallaxModule,
  chart:    ChartModule,
  tourDates: TourDatesModule,
  untangle:  UntangleModule,
  chartHero: ChartHeroModule,
  assessment: AssessmentModule,
  podcast:    PodcastModule,
  titleCard:    TitleCardModule,
  ticker:       TickerModule,
  billingBlock: BillingBlockModule,
  supergraphic: SupergraphicModule,
  ribbon:       RibbonModule,
  lightGrid:    LightGridModule,
  circuit:      CircuitModule,
  terminal:     TerminalModule,
  pavilion:     PavilionModule,
  beamway:      BeamwayModule,
}
