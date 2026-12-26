import type { DappSet } from "../lib/setkit";
import { lightmarket } from "./lightmarket";
import { lightsurvivor } from "./lightsurvivor";
import { lighttable } from "./lighttable";

/** Add new sets at the end. The order decides card numbers, and those must not change once people hold the cards. */
export const SETS: DappSet[] = [lightmarket, lighttable, lightsurvivor];
