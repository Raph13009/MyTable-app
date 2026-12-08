/** Mapbox source/layer ids and spiderfy constants for ExploreMap. */

export const SOURCE_ID = 'chefs'
export const CLUSTER_LAYER_ID = 'chefs-clusters'
export const CLUSTER_COUNT_LAYER_ID = 'chefs-cluster-count'
export const REGIONS_SOURCE_ID = 'explore-regions-focus'
export const REGIONS_FILL_LAYER_ID = 'explore-regions-focus-fill'
export const REGIONS_BORDER_LAYER_ID = 'explore-regions-focus-border'
export const REGION_DIM_SOURCE_ID = 'explore-region-dim-mask'
export const REGION_DIM_LAYER_ID = 'explore-region-dim-layer'
export const CHEF_RADIUS_SOURCE_ID = 'explore-chef-radius-source'
export const CHEF_RADIUS_FILL_LAYER_ID = 'explore-chef-radius-fill'
export const CHEF_RADIUS_STROKE_LAYER_ID = 'explore-chef-radius-stroke'
export const CHEF_SPIDER_LINES_SOURCE_ID = 'explore-chef-spider-lines'
export const CHEF_SPIDER_LINES_LAYER_ID = 'explore-chef-spider-lines-layer'

export const MIN_ZOOM_FOR_SPIDERFY = 7
export const PIXEL_PROXIMITY_THRESHOLD = 28
export const MIN_BUBBLE_GAP_PX = 10

export const BUBBLE_PADDING_H = 28
export const BUBBLE_PADDING_V = 12
export const BUBBLE_CHAR_WIDTH = 8.5
export const BUBBLE_MIN_WIDTH = 70
export const BUBBLE_MAX_WIDTH = 200
export const BUBBLE_BASE_HEIGHT = 32

export const EUROPE_MAX_BOUNDS: [[number, number], [number, number]] = [
  [-12, 34],
  [32, 72],
]

export const DEFAULT_REGION_BORDER_COLOR = '#E8E8E8'
export const FOCUS_REGION_BORDER_COLOR = '#606060'
export const RADIUS_BUBBLE_STORAGE_KEY = 'mytable_explore_radius_bubble_dismissed'
