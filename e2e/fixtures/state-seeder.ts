import { Page } from "@playwright/test";
import { Course } from "@/lib/definitions";

export interface SeedStateOptions {
  courses?: Course[];
  sessionCookie?: string;
  isAuthenticated?: boolean;
  selectedRows?: Record<string, Record<string, boolean>>;
  savedSchedules?: unknown[];
  schedules?: unknown[];
  filter?: unknown;
}

export async function seedStoreState(page: Page, options: SeedStateOptions) {
  await page.evaluate(
    async ({
      courses,
      sessionCookie,
      isAuthenticated,
      selectedRows,
      schedules,
      savedSchedules,
      filter,
    }) => {
      const parsed: { state: Record<string, unknown>; version: number } = {
        state: {},
        version: 4,
      };
      const computedSelectedRows: Record<
        string,
        Record<string, boolean>
      > = selectedRows ?? {};
      if (!selectedRows && courses) {
        courses.forEach((c) => {
          computedSelectedRows[c.courseCode] = {};
          c.classes.forEach((_, idx) => {
            computedSelectedRows[c.courseCode][idx.toString()] = true;
          });
        });
      }

      parsed.state = {
        ...parsed.state,
        ...(courses ? { courses } : {}),
        ...(courses || selectedRows
          ? { selectedRows: computedSelectedRows }
          : {}),
        ...(savedSchedules ? { savedSchedules } : {}),
        ...(schedules ? { schedules } : {}),
        ...(filter ? { filter } : {}),
        ...(sessionCookie !== undefined ? { sessionCookie } : {}),
        ...(isAuthenticated !== undefined ? { isAuthenticated } : {}),
      };

      const serialized = JSON.stringify(parsed);

      // Seed IndexedDB for Zustand persist storage (idb-keyval)
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("keyval-store");
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("keyval")) {
            db.createObjectStore("keyval");
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("keyval", "readwrite");
          const store = tx.objectStore("keyval");
          store.put(serialized, "global-state");
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            reject(tx.error);
          };
        };
        req.onerror = () => reject(req.error);
      });
    },
    {
      courses: options.courses,
      sessionCookie: options.sessionCookie,
      isAuthenticated: options.isAuthenticated,
      selectedRows: options.selectedRows,
      schedules: options.schedules,
      savedSchedules: options.savedSchedules,
      filter: options.filter,
    }
  );
}
