import type { Colors, HealthStatus } from '$lib/types';
import { Aggregator, Color, PropertyType, TemplateCategory } from '@prisma/client';

export * from './icons';

export const BASE_FIELDS = ['id', 'updatedAt', 'createdAt'] as const;

export const THEME_COLORS: Colors = {
	SLATE: 'bg-slate-200 text-slate-700 dark:bg-slate-700/60 dark:text-slate-100',
	GRAY: 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-100',
	RED: 'bg-red-600 text-white dark:bg-red-800 dark:text-red-100',
	GREEN: 'bg-green-600 text-white dark:bg-green-800 dark:text-green-100',
	BLUE: 'bg-blue-600 text-white dark:bg-blue-800 dark:text-blue-100',
	YELLOW: 'bg-yellow-600 text-white dark:bg-yellow-500 dark:text-yellow-50',
	ORANGE: 'bg-orange-600 text-white dark:bg-orange-700 dark:text-orange-100'
};

export const PROPERTY_AGGREGATOR_LABELS: Record<string, string> = {
	none: 'None',
	count: 'Count all',
	count_empty: 'Count empty',
	count_not_empty: 'Count not empty',
	avg: 'Average',
	sum: 'Sum'
};

export const DEFAULT_SORT_OPTIONS = [
	{ label: 'Name Ascending', field: 'name', order: 'asc' },
	{ label: 'Name Descending', field: 'name', order: 'desc' },
	{ label: 'Oldest Updated', field: 'updatedAt', order: 'asc' },
	{ label: 'Latest Updated', field: 'updatedAt', order: 'desc' },
	{ label: 'Recently Added', field: 'createdAt', order: 'desc' },
	{ label: 'Oldest Added', field: 'createdAt', order: 'asc' }
];

export const DEFAULT_NUMBER_DECIMALS = 2;
export const NUMBER_FORMATS = ['PERCENTAGE', 'EUR', 'USD', 'GBP', 'JPY', 'CNY'];
export const NUMBER_FORMAT_LABELS: Record<string, string> = {
	NUMBER: 'Number',
	PERCENTAGE: 'Percentage',
	EUR: 'Euro (€)',
	USD: 'US Dollar ($)',
	GBP: 'British Pound (£)',
	JPY: 'Japanese Yen (¥)',
	CNY: 'Chinese Yuan (¥)'
};

export const DEFAULT_STRING_DELIMITER = '|';

export const VALUE_NOT_DEFINED = 'Not Defined';
export const VALUE_NONE = 'None';
export const NO_ITEMS = 'Not items';

export const DEBOUNCE_INTERVAL = 1000;

export const COLLECTION_PAGE_PANEL_CTX_KEY = Symbol('COLLECTION_PAGE_PANEL_CTX_KEY');
export const TEMPLATE_PANEL_CTX_KEY = Symbol('TEMPLATE_PANEL_CTX_KEY');
export const USER_CTX_KEY = Symbol('USER_CTX_KEY');
export const MAX_VISIBLE_VIEWS_TAB = 3;
export const MAX_COLLECTION_NAME_LENGTH = 50;
export const MAX_VIEW_NAME_LENGTH = 50;
export const MAX_PROPERTY_NAME_LENGTH = 50;
export const MAX_PROPERTY_OPTION_NAME_LENGTH = 50;
export const MAX_ITEM_NAME_LENGTH = 100;
export const MAX_GROUP_NAME_LENGTH = 50;
export const MAX_PROPERTY_NUMERIC_LENGTH = 10;
export const MAX_PROPERTY_TEXT_LENGTH = 255;
export const MAX_PROPERTY_TEXT_OVERVIEW_LENGTH = 30;
export const MAX_PROPERTY_LINK_OVERVIEW_LENGTH = 20;
export const ITEMS_CHUNK_SIZE = 25;
export const MAX_PROPERTY_FILE_COUNT = 5;
export const MAX_FILE_SIZE = 20 * 1024 * 1024;
export const MAX_VISIBLE_FILES = 3;
export const MAX_FILE_NAME_OVERVIEW_LENGTH = 60;

export const ALLOWED_IMAGES_TYPES = [
	'image/png',
	'image/jpeg',
	'image/gif',
	'image/webp',
	'image/svg+xml'
];

export const ALLOWED_ATTACHMENT_TYPES = [
	'application/pdf',
	'text/plain',
	'application/zip',
	'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
	'video/mp4',
	'video/webm',
	'video/quicktime',
	'audio/mpeg'
];

export const DEFAULT_FEEDBACK_ERR_MESSAGE = 'Something went wrong :(, try again';
export const DEFAULT_COPY_TO_CLIPBOARD_MESSAGE = 'Copied to clipboard';
export const DEFAULT_COLLECTION_SHORT_VIEW_ID = 1;
export const DEFAULT_COLLECTION_ICON = 'folder';
export const NEW_COLLECTION_NAME = 'New collection';
export const NEW_GROUP_NAME = 'New group';

export const APP_BUCKET = 'app';
export const DEFAULT_PRESIGNED_URL_UPLOAD_DURATION = 5 * 60;
export const DEFAULT_PRESIGNED_URL_DOWNLOAD_DURATION = 5 * 60;

export const DATABASE_DEGRADED_MS = 200;
export const STORAGE_DEGRADED_MS = 500;

export const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export const LOCALE = 'en-US';
export const WEEK_DAYS: { [key: number]: string } = {
	0: 'Sunday',
	1: 'Monday',
	2: 'Tuesday',
	3: 'Wednesday',
	4: 'Thursday',
	5: 'Friday',
	6: 'Saturday'
};

export const SCREEN_LG_MEDIA_QUERY = 'min-width: 1024px';

export const IS_DONE_FIELD = 'done';
export const NAME_FIELD = 'name';
export const ITEMS_INTERACTIVE_FIELDS = [IS_DONE_FIELD, NAME_FIELD];
export const ITEMS_INTERACTIVE_FIELDS_TYPES: Record<string, PropertyType> = {
	[IS_DONE_FIELD]: PropertyType.CHECKBOX,
	[NAME_FIELD]: PropertyType.TEXT
};

export const NUMBERICAL_PROPERTY_TYPES: PropertyType[] = [PropertyType.NUMBER];

export const PROPERTIES_THAT_USE_INPUT: PropertyType[] = [
	PropertyType.TEXT,
	PropertyType.NUMBER,
	PropertyType.URL
];

export const PROPERTIES_WITH_LISTABLE_OPTIONS: PropertyType[] = [
	PropertyType.SELECT,
	PropertyType.MULTISELECT
];

export const PROPERTIES_THAT_USE_SELECTOR: PropertyType[] = [
	...PROPERTIES_WITH_LISTABLE_OPTIONS,
	PropertyType.RELATION
];

export const FILTERABLE_PROPERTY_TYPES: PropertyType[] = [
	...PROPERTIES_THAT_USE_SELECTOR,
	PropertyType.CHECKBOX
];

export const GROUPABLE_PROPERTY_TYPES: PropertyType[] = [
	...PROPERTIES_THAT_USE_SELECTOR,
	PropertyType.CHECKBOX
];

export const PROPERTIES_THAT_CAN_HAVE_DEFAULT_VALUE: PropertyType[] = [
	...PROPERTIES_THAT_USE_SELECTOR,
	PropertyType.CHECKBOX
];

export const PROPERTIES_WITHOUT_REF: PropertyType[] = [PropertyType.CREATED, PropertyType.BUNDLE];

export const PROPERTY_UNIVERSAL_AGGREGATORS: Aggregator[] = [
	Aggregator.COUNT,
	Aggregator.COUNT_EMPTY,
	Aggregator.COUNT_NOT_EMPTY
];
export const NUMBERICAL_PROPERTY_EXCLUSIVE_AGGREGATORS: Aggregator[] = [
	Aggregator.SUM,
	Aggregator.AVG
];

export const ANIMATION_DURATION = 150;

export const SLIDE_PARAMS = { delay: 10, duration: ANIMATION_DURATION };

export const HEALTH_STATUS = {
	HEALTHY: 'healthy',
	DEGRADED: 'degraded',
	UNHEALTHY: 'unheathy'
} as const;

export const HEALTH_STATUS_COLORS: Record<HealthStatus, Color> = {
	healthy: Color.GREEN,
	degraded: Color.YELLOW,
	unheathy: Color.RED
};

export const TEMPLATE_CATEGORY_LABELS: Record<TemplateCategory, string> = {
	[TemplateCategory.PRODUCTIVITY]: 'Productivity',
	[TemplateCategory.PERSONAL_LIFE]: 'Personal Life',
	[TemplateCategory.FINANCE_SHOPPING]: 'Finance & Shopping',
	[TemplateCategory.HOBBIES_ENTERTAINMENT]: 'Hobbies & Entertainment'
};

export const TEMPLATE_CATEGORY_COLORS: Record<TemplateCategory, Color> = {
	[TemplateCategory.PRODUCTIVITY]: Color.BLUE,
	[TemplateCategory.PERSONAL_LIFE]: Color.ORANGE,
	[TemplateCategory.FINANCE_SHOPPING]: Color.GREEN,
	[TemplateCategory.HOBBIES_ENTERTAINMENT]: Color.YELLOW
};

export const DEFAULT_EDITOR_CONTENT = {
	type: 'doc',
	content: [{ type: 'paragraph' }]
};
