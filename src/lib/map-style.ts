// Base map style for the driver map. Loaded only by dynamic import() from TripMap, so it stays out of the entry chunk.
//
// Derived from OpenFreeMap "Positron" (https://openfreemap.org, style by OpenFreeMap, derived from OpenMapTiles).
// Licence: code BSD-3-Clause, design CC-BY 4.0. Data from OpenStreetMap (ODbL).
// Changes: restyled to the app's neutral Lyra palette; removed the Natural Earth hillshade raster, the sprite and
// every icon, POIs, buildings, aeroways, railways, paths, tunnels, bridges, water/landcover detail and most
// labels; one label language (see MAP_LABEL_FIELD); our own background layer first, so the map reads offline.
import type {
	ExpressionSpecification,
	LayerSpecification,
	StyleSpecification,
} from "maplibre-gl";
import {
	MAP_ATTRIBUTION_HTML,
	MAP_GLYPHS_URL,
	MAP_TILES_URL,
} from "./constants";
import {
	MAP_BACKGROUND_CSS,
	MAP_ROAD_CASING_COLOR,
	MAP_ROAD_COLOR,
	MAP_TEXT_COLOR,
	MAP_WATER_COLOR,
	type Rgba,
} from "./map-colors";

export const MAP_SOURCE_ID = "openmaptiles";

/**
 * Label text: one language. English now (name_en, then the Latin transliteration, then the local name).
 * For Japanese later use: ["coalesce", ["get", "name:ja"], ["get", "name"]].
 */
export const MAP_LABEL_FIELD: ExpressionSpecification = [
	"coalesce",
	["get", "name_en"],
	["get", "name:latin"],
	["get", "name"],
];

const css = ([r, g, b]: Rgba) => `rgb(${r}, ${g}, ${b})`;

const PARK = "rgb(241, 243, 241)";
const RESIDENTIAL = "rgb(242, 242, 243)";
const WATERWAY = "rgb(210, 218, 225)";
const BOUNDARY = "rgb(204, 204, 208)";
const WATER_TEXT = "rgb(98, 112, 130)";
const TEXT = css(MAP_TEXT_COLOR);
const HALO = "rgb(255, 255, 255)";
const FONT = ["Noto Sans Regular"];
const FONT_ITALIC = ["Noto Sans Italic"];

const line = (
	id: string,
	sourceLayer: string,
	filter: ExpressionSpecification,
	paint: Record<string, unknown>,
	extra: Record<string, unknown> = {},
) =>
	({
		id,
		type: "line",
		source: MAP_SOURCE_ID,
		"source-layer": sourceLayer,
		filter,
		layout: { "line-cap": "round", "line-join": "round" },
		paint,
		...extra,
	}) as LayerSpecification;

const label = (
	id: string,
	sourceLayer: string,
	filter: ExpressionSpecification,
	layout: Record<string, unknown>,
	paint: Record<string, unknown>,
	extra: Record<string, unknown> = {},
) =>
	({
		id,
		type: "symbol",
		source: MAP_SOURCE_ID,
		"source-layer": sourceLayer,
		filter,
		layout: { "text-field": MAP_LABEL_FIELD, "text-font": FONT, ...layout },
		paint: {
			"text-color": TEXT,
			"text-halo-color": HALO,
			"text-halo-width": 1.5,
			...paint,
		},
		...extra,
	}) as LayerSpecification;

const isClass = (...classes: string[]): ExpressionSpecification => [
	"match",
	["get", "class"],
	classes,
	true,
	false,
];
const MAJOR = isClass("primary", "secondary", "tertiary", "trunk");
const MINOR = isClass("minor", "service", "track");
const MOTORWAY = isClass("motorway");
const roadWidth = (a: number, b: number, c: number, d: number) =>
	[
		"interpolate",
		["exponential", 1.4],
		["zoom"],
		a,
		b,
		20,
		c * d,
	] as ExpressionSpecification;

export const MAP_STYLE: StyleSpecification = {
	version: 8,
	glyphs: MAP_GLYPHS_URL,
	sources: {
		[MAP_SOURCE_ID]: {
			type: "vector",
			url: MAP_TILES_URL,
			attribution: MAP_ATTRIBUTION_HTML,
		},
	},
	layers: [
		{
			id: "background",
			type: "background",
			paint: { "background-color": MAP_BACKGROUND_CSS },
		},
		{
			id: "park",
			type: "fill",
			source: MAP_SOURCE_ID,
			"source-layer": "park",
			paint: { "fill-color": PARK },
		},
		{
			id: "landuse_residential",
			type: "fill",
			source: MAP_SOURCE_ID,
			"source-layer": "landuse",
			maxzoom: 16,
			filter: ["==", ["get", "class"], "residential"],
			paint: { "fill-color": RESIDENTIAL },
		},
		{
			id: "water",
			type: "fill",
			source: MAP_SOURCE_ID,
			"source-layer": "water",
			filter: ["!=", ["get", "brunnel"], "tunnel"],
			paint: { "fill-color": css(MAP_WATER_COLOR), "fill-antialias": true },
		},
		line(
			"waterway",
			"waterway",
			["has", "class"],
			{ "line-color": WATERWAY, "line-width": 1 },
			{ minzoom: 8 },
		),
		line(
			"highway_minor",
			"transportation",
			MINOR,
			{
				"line-color": css(MAP_ROAD_COLOR),
				"line-width": [
					"interpolate",
					["exponential", 1.55],
					["zoom"],
					13,
					1.2,
					20,
					16,
				],
			},
			{ minzoom: 12 },
		),
		line(
			"highway_major_casing",
			"transportation",
			MAJOR,
			{
				"line-color": css(MAP_ROAD_CASING_COLOR),
				"line-width": roadWidth(8, 2.4, 1, 24),
			},
			{ minzoom: 8 },
		),
		line(
			"highway_major_inner",
			"transportation",
			MAJOR,
			{
				"line-color": css(MAP_ROAD_COLOR),
				"line-width": roadWidth(8, 1.4, 1, 20),
			},
			{ minzoom: 8 },
		),
		line(
			"highway_motorway_casing",
			"transportation",
			MOTORWAY,
			{
				"line-color": css(MAP_ROAD_CASING_COLOR),
				"line-width": roadWidth(5, 2.4, 1, 30),
			},
			{ minzoom: 5 },
		),
		line(
			"highway_motorway_inner",
			"transportation",
			MOTORWAY,
			{
				"line-color": css(MAP_ROAD_COLOR),
				"line-width": roadWidth(5, 1.4, 1, 24),
			},
			{ minzoom: 5 },
		),
		line(
			"boundary_state",
			"boundary",
			[
				"all",
				[">=", ["get", "admin_level"], 3],
				["<=", ["get", "admin_level"], 4],
				["!=", ["get", "maritime"], 1],
			],
			{
				"line-color": BOUNDARY,
				"line-dasharray": [2, 2],
				"line-width": 0.8,
				"line-opacity": 0.7,
			},
			{ minzoom: 6 },
		),
		line(
			"boundary_country",
			"boundary",
			[
				"all",
				["==", ["get", "admin_level"], 2],
				["!=", ["get", "maritime"], 1],
			],
			{ "line-color": BOUNDARY, "line-width": 1 },
		),
		label(
			"water_name",
			"water_name",
			["match", ["geometry-type"], ["MultiPoint", "Point"], true, false],
			{
				"text-font": FONT_ITALIC,
				"text-size": 11,
				"text-letter-spacing": 0.15,
				"text-max-width": 5,
			},
			{ "text-color": WATER_TEXT, "text-halo-color": css(MAP_WATER_COLOR) },
		),
		label(
			"highway_name_major",
			"transportation_name",
			MAJOR,
			{
				"symbol-placement": "line",
				"text-rotation-alignment": "map",
				"text-size": 11,
			},
			{},
			{ minzoom: 12.5 },
		),
		label(
			"label_village",
			"place",
			isClass("village"),
			{ "text-size": 11, "text-max-width": 8 },
			{},
			{ minzoom: 10 },
		),
		label(
			"label_town",
			"place",
			isClass("town"),
			{ "text-size": 12, "text-max-width": 8 },
			{},
			{ minzoom: 7 },
		),
		label(
			"label_city",
			"place",
			isClass("city"),
			{
				"text-size": [
					"interpolate",
					["linear"],
					["zoom"],
					4,
					11,
					7,
					13,
					11,
					16,
				],
				"text-max-width": 8,
			},
			{},
			{ minzoom: 4 },
		),
		label(
			"label_state",
			"place",
			isClass("state"),
			{
				"text-size": 11,
				"text-letter-spacing": 0.15,
				"text-transform": "uppercase",
				"text-max-width": 9,
			},
			{},
			{ minzoom: 5, maxzoom: 8 },
		),
		label(
			"label_country",
			"place",
			isClass("country"),
			{ "text-size": 12, "text-max-width": 8 },
			{},
			{ minzoom: 2, maxzoom: 6 },
		),
	],
};
