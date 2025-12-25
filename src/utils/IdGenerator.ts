/**
 * Utility for generating unique IDs
 */

export class IdGenerator {
  /**
   * Generates a simple UUID v4 alternative (for environments without crypto)
   */
  static generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Generates a short ID for display purposes
   */
  static generateShortId(): string {
    return Math.random().toString(36).substr(2, 8).toUpperCase();
  }
}
