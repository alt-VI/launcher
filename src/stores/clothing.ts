// Clothing store: loads the read-only clothing spec database and tracks the
// user's online outfit selection. Built on top of the character/multiplayer
// system - clothing items are mapped to character outfit items (piece + variant).
import { createStore } from './store';
import { ipc } from '../utils/ipc';

export interface ClothingGender {
  value: 'unknown' | 'female' | 'male';
  label: string;
}

export interface ClothingPiece {
  hash: string;
  slug: string;
  gender: 'unknown' | 'female' | 'male';
}

export interface ClothingCategory {
  hash: string;
  slug: string;
}

export interface ClothingPieceType {
  hash: string;
  slug: string;
}

export interface OutfitItem {
  piece: string;
  variant: string;
  drawable?: string | null;
}

export interface ClothingState {
  // Database
  databaseLoaded: boolean;
  loading: boolean;
  error: string | null;
  categories: ClothingCategory[];
  pieceTypes: ClothingPieceType[];
  pieces: ClothingPiece[];

  // Active outfit (the character's currently selected clothing)
  outfit: OutfitItem[];
  gender: 'male' | 'female';

  // UI filters
  searchQuery: string;
  filterGender: 'all' | 'male' | 'female' | 'unknown';
  filterCategory: string;

  // Actions
  loadDatabase(): Promise<void>;
  setOutfit(outfit: OutfitItem[]): void;
  addOutfitItem(item: OutfitItem): void;
  removeOutfitItem(piece: string): void;
  setGender(gender: 'male' | 'female'): void;
  setSearchQuery(query: string): void;
  setFilterGender(filter: 'all' | 'male' | 'female' | 'unknown'): void;
  setFilterCategory(category: string): void;

  // Derived
  filteredPieces(): ClothingPiece[];
  outfitPieces(): (ClothingPiece & { variant: string })[];
}

const initialState: ClothingState = {
  databaseLoaded: false,
  loading: false,
  error: null,
  categories: [],
  pieceTypes: [],
  pieces: [],
  outfit: [],
  gender: 'male',
  searchQuery: '',
  filterGender: 'all',
  filterCategory: 'all',
  async loadDatabase(this: ClothingState) {
    this.loading = true;
    this.error = null;
    try {
      const db = await ipc.getClothingDatabase();
      this.categories = db.categories || [];
      this.pieceTypes = db.piece_types || [];
      this.pieces = (db.pieces || []).map((p: any) => ({
        hash: p.hash,
        slug: p.slug,
        gender: p.gender,
      }));
      this.databaseLoaded = true;
    } catch (e: any) {
      this.error = String(e?.message || e);
      console.error('Failed to load clothing database:', e);
    } finally {
      this.loading = false;
    }
  },
  setOutfit(this: ClothingState, outfit: OutfitItem[]) {
    this.outfit = outfit;
  },
  addOutfitItem(this: ClothingState, item: OutfitItem) {
    const existing = this.outfit.findIndex((i) => i.piece === item.piece);
    if (existing >= 0) {
      this.outfit[existing] = item;
    } else {
      this.outfit.push(item);
    }
  },
  removeOutfitItem(this: ClothingState, piece: string) {
    this.outfit = this.outfit.filter((i) => i.piece !== piece);
  },
  setGender(this: ClothingState, gender: 'male' | 'female') {
    this.gender = gender;
  },
  setSearchQuery(this: ClothingState, query: string) {
    this.searchQuery = query;
  },
  setFilterGender(this: ClothingState, filter: 'all' | 'male' | 'female' | 'unknown') {
    this.filterGender = filter;
  },
  setFilterCategory(this: ClothingState, category: string) {
    this.filterCategory = category;
  },
  filteredPieces(this: ClothingState): ClothingPiece[] {
    let result = this.pieces;
    if (this.filterGender !== 'all') {
      result = result.filter((p) => p.gender === this.filterGender);
    }
    if (this.filterCategory !== 'all') {
      result = result.filter((p) => p.slug.startsWith(`${this.filterCategory}_`));
    }
    const q = this.searchQuery.toLowerCase().trim();
    if (q) {
      result = result.filter((p) => p.slug.toLowerCase().includes(q));
    }
    return result;
  },
  outfitPieces(this: ClothingState): (ClothingPiece & { variant: string })[] {
    return this.outfit.map((item) => {
      const piece = this.pieces.find((p) => p.slug === item.piece);
      return {
        ...(piece || { hash: '', slug: item.piece, gender: 'unknown' }),
        variant: item.variant,
      };
    });
  },
};

export const useClothingStore = createStore<ClothingState>('clothing', initialState, {
  loadDatabase(this: ClothingState) {
    return initialState.loadDatabase.call(this);
  },
  setOutfit(this: ClothingState, outfit: OutfitItem[]) {
    initialState.setOutfit.call(this, outfit);
  },
  addOutfitItem(this: ClothingState, item: OutfitItem) {
    initialState.addOutfitItem.call(this, item);
  },
  removeOutfitItem(this: ClothingState, piece: string) {
    initialState.removeOutfitItem.call(this, piece);
  },
  setGender(this: ClothingState, gender: 'male' | 'female') {
    initialState.setGender.call(this, gender);
  },
  setSearchQuery(this: ClothingState, query: string) {
    initialState.setSearchQuery.call(this, query);
  },
  setFilterGender(this: ClothingState, filter: 'all' | 'male' | 'female' | 'unknown') {
    initialState.setFilterGender.call(this, filter);
  },
  setFilterCategory(this: ClothingState, category: string) {
    initialState.setFilterCategory.call(this, category);
  },
  filteredPieces(this: ClothingState): ClothingPiece[] {
    return initialState.filteredPieces.call(this);
  },
  outfitPieces(this: ClothingState): (ClothingPiece & { variant: string })[] {
    return initialState.outfitPieces.call(this);
  },
});
