import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
const {chromium,devices}=createRequire(import.meta.url)('playwright');
const [activo,anterior,ambas]=process.argv.slice(2);
for(const url of [activo,anterior,ambas]) assert.equal(new URL(url).hostname,'127.0.0.1');
const browser=await chromium.launch();
try {
  const prioridad = await browser.newPage();
  await prioridad.goto(ambas);
  await prioridad.locator('button.disclosure-head').filter({hasText:'Detalle de la carga y recursos'}).waitFor();
  assert.equal(await prioridad.getByRole('group',{name:'Modalidad de la cotización'}).count(),0);
  await prioridad.close();
  for(const perfil of [{...devices['Pixel 7'],colorScheme:'dark'},{viewport:{width:1366,height:768}}]) {
    for (const caso of ['sin-desgaste', 'sin-fijos', 'ambas-tarifas']) {
      const ctx=await browser.newContext(perfil);
      const page=await ctx.newPage();
      const errores=[];
      page.on('pageerror',e=>errores.push(e.message));
      page.on('dialog',d=>d.accept());
      await page.goto(anterior);
      await page.getByLabel('Desde (A)').waitFor();
      assert.equal(await page.getByRole('group',{name:'Modalidad de la cotización'}).count(),0);
      await page.goto(activo);
      const boton=name=>page.getByRole('button',{name,exact:true});
      const simple=boton('Simplificada'), detallada=boton('Detallada');
      await simple.waitFor();
      assert.equal(await simple.getAttribute('aria-pressed'),'true');
      await page.getByLabel('Desde (A)').fill('Punto A ficticio');
      await page.getByLabel('Hasta (B)').fill('Punto B ficticio');
      await boton('Ingresar km y minutos a mano').click();
      await page.getByLabel('Km tramo 1',{exact:true}).fill('25');
      await page.getByLabel('Minutos tramo 1',{exact:true}).fill('40');
      await boton('Cargar ejemplo ficticio').click();
      await detallada.click();
      const fijo=page.getByLabel('Parte de tus gastos fijos',{exact:true});
      await fijo.fill('1500');
      await page.getByText('Qué incluyen mis tarifas', {exact:true}).click();
      for (const tarifa of ['Incluidos en tus gastos fijos por hora','Incluidos en tu desgaste por km']) {
        await page.getByRole('group', {name:tarifa}).getByLabel('Mantenciones', {exact:true}).check();
      }
      await page.getByRole('group',{name:'Incluidos en tu desgaste por km'}).getByLabel('Depreciación',{exact:true}).check();
      await page.getByText('Qué incluyen mis tarifas', {exact:true}).click();
      const doble = 'Las mantenciones figuran en ambas tarifas. Cuéntalas una sola vez.';
      const depreciacion = 'La depreciación corresponde a los gastos fijos.';
      await page.getByText(doble, {exact:true}).waitFor();
      await page.getByText(depreciacion, {exact:true}).waitFor();
      await page.getByLabel('Precio que vas a cobrar').fill('55000');
      await simple.click();
      assert.equal(await fijo.count(),0);
      assert.equal(await boton('Crear cotización').isEnabled(),false);
      await boton('Mantener este precio').click();
      await detallada.click();
      assert.equal((await fijo.inputValue()).replaceAll('.',''),'1500');
      if (caso === 'sin-desgaste') await simple.click();
      await page.locator('summary').filter({hasText:'Cobertura de los datos'}).click();
      const declaracion = page.getByLabel('Declaración de otros gastos');
      assert.equal(await declaracion.locator('option[value="cero_comprobado"]').count(), 0);
      const opciones = { 'sin-desgaste':'desconocido', 'sin-fijos':'cero_declarado', 'ambas-tarifas':'no_aplicable' };
      await declaracion.selectOption(opciones[caso]);
      if (caso !== 'ambas-tarifas') {
        const nombre = caso === 'sin-desgaste' ? 'Desgaste' : 'Gastos fijos';
        const partida = page.locator('.modal-partida').filter({has:page.getByText(nombre,{exact:true})});
        await partida.getByRole('button',{name:'No incluir en esta cotización'}).click();
      }
      if(await boton('Mantener este precio').isVisible()) await boton('Mantener este precio').click();
      await boton('Crear cotización').click();
      await page.getByLabel('Cliente',{exact:true}).fill('Ensayo modalidad');
      await boton('Guardar cotización').click();
      await page.locator('article.doc').waitFor();
      await page.reload();
      await boton('Mis trabajos').click();
      const alcance = page.getByLabel('Cobertura privada de la cotización');
      const modo = caso === 'sin-desgaste' ? 'Simplificada' : 'Detallada';
      async function comprobarAlcance() {
        await alcance.getByText(modo,{exact:true}).waitFor();
        for (const [aviso, esperado] of [
          ['Sin desgaste por decisión tuya.', caso === 'sin-desgaste'],
          ['Sin gastos fijos por modalidad.', caso === 'sin-desgaste'],
          ['Sin gastos fijos por decisión tuya.', caso === 'sin-fijos'],
          [doble, caso === 'ambas-tarifas'], [depreciacion, caso !== 'sin-desgaste'],
        ]) {
          if (esperado) await alcance.getByText(aviso,{exact:true}).waitFor();
          else assert.equal(await alcance.getByText(aviso,{exact:true}).count(), 0);
        }
      }
      await comprobarAlcance();
      await boton('Ver cotización').click();
      await comprobarAlcance();
      const doc=page.locator('article.doc');
      await doc.waitFor();
      assert.doesNotMatch(await doc.innerText(),/simplificada|detallada|remuneración|desgaste|excedente|procedencia|gastos fijos|mantenciones|depreciación/i);
      assert.doesNotMatch(decodeURIComponent(await page.getByRole('link',{name:'Enviar por WhatsApp'}).getAttribute('href')),/simplificada|detallada|remuneración|desgaste|excedente|procedencia|gastos fijos|mantenciones|depreciación/i);
      const pdf = await page.pdf({format:'A4'});
      const impreso = execFileSync('pdftotext',['-layout','-','-'],{input:pdf,encoding:'utf8'});
      assert.match(impreso,/Ensayo modalidad/);
      assert.doesNotMatch(impreso,/simplificada|detallada|remuneración|desgaste|excedente|procedencia|gastos fijos|mantenciones|depreciación/i);
      const registros=await page.evaluate(()=>JSON.parse(localStorage.getItem('cotizador.trabajos.v1')));
      const s=registros[0].internal;
      assert.equal(s.schemaVersion,4);
      assert.equal(s.economia.estadoPartidas.otros, opciones[caso]);
      const otro = s.economia.parametros.otherCosts;
      assert.equal(otro.valor, caso === 'sin-desgaste' ? null : 0);
      assert.equal(otro.procedencia.clase, caso === 'sin-desgaste' ? 'faltante' : 'declarado');
      if (caso === 'ambas-tarifas') assert.equal(otro.procedencia.fuente.detalle, 'El servicio no requiere otros desembolsos');
      assert.equal(s.economia.modalidad, modo.toLowerCase());
      if (caso !== 'ambas-tarifas') {
        const motivo = caso === 'sin-desgaste' ? 'excluido_modalidad' : 'excluido_usuario';
        assert.equal(s.economia.estadoPartidas.gastosFijos, motivo);
        assert.ok(!Object.hasOwn(s.economia.parametros,'fixedPerHour'));
        assert.ok(!s.economia.partidas.some(p=>p.id==='gastosFijos'));
      }
      await boton('Mis trabajos').click();
      await comprobarAlcance();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
      assert.deepEqual(errores,[]);
      await ctx.close();
      console.log('A-89 OK:', caso, 'emisión, reapertura, avisos privados y canales de cliente.');
    }
  }
} finally {await browser.close();}
