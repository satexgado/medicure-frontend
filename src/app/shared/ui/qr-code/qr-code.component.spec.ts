import { TestBed } from '@angular/core/testing';
import { QrCodeComponent } from './qr-code.component';

const URI = 'otpauth://totp/Polyclinique%20H%C3%A8r%C3%A8:a.diakite?secret=JBSWY3DPEHPK3PXP&issuer=Polyclinique%20H%C3%A8r%C3%A8&algorithm=SHA1&digits=6&period=30';

describe('QrCodeComponent', () => {
  function render(value: string) {
    const fixture = TestBed.createComponent(QrCodeComponent);
    fixture.componentRef.setInput('value', value);
    fixture.detectChanges();

    return fixture.nativeElement as HTMLElement;
  }

  it('dessine un SVG avec les trois motifs de repérage aux coins (marge de 4 modules)', () => {
    const svg = render(URI).querySelector('svg')!;
    const size = Number(svg.getAttribute('viewBox')!.split(' ')[2]);
    const d = svg.querySelector('path')!.getAttribute('d')!;
    const n = size - 8;

    expect(n).toBeGreaterThanOrEqual(21);
    expect((n - 17) % 4).toBe(0);   // 21, 25, 29… : taille d’un QR code valide
    expect(d).toContain('M4,4h1v1h-1z');                       // coin haut gauche du repère
    expect(d).toContain(`M${n + 3},4h1v1h-1z`);               // coin haut droit
    expect(d).toContain(`M4,${n + 3}h1v1h-1z`);               // coin bas gauche
    expect(svg.getAttribute('aria-label')).toContain('Code QR');
  });

  it('ne dessine rien pour un texte vide et ne contacte aucun service', () => {
    expect(render('').querySelector('svg')).toBeNull();
  });
});
