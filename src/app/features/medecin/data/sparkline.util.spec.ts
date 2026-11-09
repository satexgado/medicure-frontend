import { sparkline } from './sparkline.util';

describe('sparkline', () => {
  it('place le minimum en bas et le maximum en haut', () => {
    expect(sparkline([1, 3])).toBe('4.0,28.0 92.0,4.0');
  });

  it('répartit les points sur la largeur', () => {
    const points = sparkline([12.5, 13, 12, 13.5, 13]).split(' ');
    expect(points).toHaveLength(5);
    expect(points[0].startsWith('4.0,')).toBe(true);
    expect(points[4].startsWith('92.0,')).toBe(true);
  });

  it("ne plante pas sur une série vide, d'un point ou constante", () => {
    expect(sparkline([])).toBe('');
    expect(sparkline([5])).toBe('4,16 92,16');
    expect(sparkline([7, 7, 7])).toBe('4.0,28.0 48.0,28.0 92.0,28.0');
  });
});
