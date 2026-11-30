/** Conserva los decimales declarados y los cocientes de km/l y minutos/60 hasta
 * elegir el sentido del redondeo. Nunca se serializa en el borrador o snapshot. */
export class Fraccion {
  private readonly n: bigint;
  private readonly d: bigint;

  private constructor(n: bigint, d: bigint) {
    this.n = n;
    this.d = d;
  }

  static de(valor: number): Fraccion {
    if (!Number.isFinite(valor)) throw new RangeError('Se necesita un número finito');
    const [mantisa, exponente] = valor.toString().split('e');
    const [entero, decimal = ''] = mantisa!.split('.');
    const escala = decimal.length - Number(exponente ?? 0);
    const digitos = BigInt(entero! + decimal);
    return new Fraccion(digitos * 10n ** BigInt(Math.max(0, -escala)), 10n ** BigInt(Math.max(0, escala)));
  }

  private static reducida(n: bigint, d: bigint): Fraccion {
    if (d <= 0n) throw new RangeError('El divisor debe ser positivo');
    let a = n < 0n ? -n : n;
    let b = d;
    while (b !== 0n) [a, b] = [b, a % b];
    return new Fraccion(n / a, d / a);
  }

  sumar(b: Fraccion) { return Fraccion.reducida(this.n * b.d + b.n * this.d, this.d * b.d); }
  restar(b: Fraccion) { return Fraccion.reducida(this.n * b.d - b.n * this.d, this.d * b.d); }
  multiplicar(b: Fraccion) { return Fraccion.reducida(this.n * b.n, this.d * b.d); }
  dividir(b: Fraccion) { return Fraccion.reducida(this.n * b.d, this.d * b.n); }

  piso(): bigint {
    return this.n / this.d - (this.n % this.d < 0n ? 1n : 0n);
  }

  techo(): bigint {
    return this.n / this.d + (this.n % this.d > 0n ? 1n : 0n);
  }

  alMilSuperior(): Fraccion {
    return new Fraccion(this.dividir(Fraccion.de(1000)).techo() * 1000n, 1n);
  }

  numero(): number {
    const n = Number(this.n);
    const d = Number(this.d);
    if (Number.isFinite(n) && Number.isFinite(d)) return n / d;
    // Si alguno de los enteros supera el rango binario, convierte su cociente en
    // notación científica, incluso para los valores subnormales admitidos por JS.
    const abs = this.n < 0n ? -this.n : this.n;
    const escala = 18 + this.d.toString().length - abs.toString().length;
    const cifras = abs * 10n ** BigInt(Math.max(0, escala)) / (this.d * 10n ** BigInt(Math.max(0, -escala)));
    return Number(`${this.n < 0n ? '-' : ''}${cifras}e${-escala}`);
  }
}
