document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('calc-form');
  const resultsSection = document.getElementById('results');
  const avgReturnSpan = document.getElementById('avg-return');
  const finalValueSpan = document.getElementById('final-value');
  
  const apiKey = '0QFY61VDGBVXEVIT'; // Tu clave API de Alpha Vantage
  const baseUrl = 'https://www.alphavantage.co/query?';

  // Manejar el envío del formulario
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    
    const ticker = document.getElementById('ticker').value.trim().toUpperCase();
    const period = parseInt(document.getElementById('period').value, 10);
    const amount = parseFloat(document.getElementById('amount').value);

    // Validación básica
    if (!ticker || isNaN(period) || isNaN(amount) || period <= 0 || amount <= 0) {
      alert('Por favor ingrese valores válidos.');
      return;
    }

    // Obtener datos históricos de Alpha Vantage
    getHistoricalData(ticker)
      .then(data => {
        const cagr = calculateCAGR(data); // Usamos el cálculo CAGR
        const ratePercent = (cagr * 100).toFixed(2); // Rendimiento compuesto anual
        const values = [];
        
        // Calcular valores para cada año con el rendimiento compuesto
        for (let i = 0; i <= period; i++) {
          const value = amount * Math.pow(1 + cagr, i);
          values.push(parseFloat(value.toFixed(2)));
        }

        // Generar etiquetas de los periodos (años)
        const labels = [];
        for (let i = 0; i <= period; i++) {
          labels.push(i === 0 ? 'Inicio' : `Año ${i}`);
        }

        // Actualizar textos de resultados
        avgReturnSpan.textContent = `${ratePercent}%`;
        finalValueSpan.textContent = `$${values[period].toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`;

        // Dibujar el gráfico SVG
        drawSvgChart(labels, values);

        // Mostrar la sección de resultados
        resultsSection.style.display = 'block';
        resultsSection.scrollIntoView({ behavior: 'smooth' });
      })
      .catch(error => {
        console.error('Error al obtener los datos históricos', error);
        alert('Error al obtener los datos de la acción. Intenta nuevamente más tarde.');
      });
  });

  /**
   * Obtiene los datos históricos de una acción utilizando la API de Alpha Vantage.
   * @param {string} ticker El símbolo bursátil de la acción.
   * @returns {Promise<Array>} Los datos históricos de la acción.
   */
  function getHistoricalData(ticker) {
    const url = `${baseUrl}function=TIME_SERIES_MONTHLY&symbol=${ticker}&apikey=${apiKey}`;
    return axios.get(url)
      .then(response => {
        const timeSeries = response.data['Monthly Time Series'];
        const data = Object.keys(timeSeries).map(date => ({
          date: date,
          close: parseFloat(timeSeries[date]['4. close']),
        }));

        // Filtrar solo los últimos 10 años
        const tenYearsAgo = new Date();
        tenYearsAgo.setFullYear(tenYearsAgo.getFullYear() - 10);
        const filteredData = data.filter(entry => {
          const entryDate = new Date(entry.date);
          return entryDate >= tenYearsAgo;
        });

        return filteredData.reverse(); // Los datos están ordenados de más recientes a más antiguos
      })
      .catch(error => {
        console.error('Error al obtener los datos históricos', error);
        throw error;
      });
  }

  /**
   * Calcula el rendimiento compuesto anual (CAGR) a partir de los datos históricos de precios de cierre.
   * @param {Array} data Datos históricos de la acción.
   * @returns {number} El rendimiento compuesto anual (CAGR) en formato decimal.
   */
  function calculateCAGR(data) {
    if (data.length < 2) return 0; // Si no hay suficientes datos, retornamos 0

    const firstClose = data[0].close;  // Primer precio de cierre
    const lastClose = data[data.length - 1].close;  // Último precio de cierre
    const years = data.length / 12;  // Supongamos que hay 12 meses por año
    
    // Calculamos el CAGR usando la fórmula
    const cagr = Math.pow(lastClose / firstClose, 1 / years) - 1;
    return cagr; // Rendimiento anual compuesto
  }

  /**
   * Dibuja un gráfico de líneas en un elemento SVG existente para representar el crecimiento de valores en el tiempo.
   * @param {string[]} labels Etiquetas de los ejes X
   * @param {number[]} values Valores asociados a cada período
   */
  function drawSvgChart(labels, values) {
    const svg = document.getElementById('resultChart');
    // Limpiar cualquier contenido previo
    svg.innerHTML = '';

    // Utilizar un sistema de coordenadas fijo mediante viewBox
    const width = 600;
    const height = 350;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    // Definir márgenes internos para dejar espacio a las etiquetas de los ejes
    const margin = { top: 20, right: 30, bottom: 40, left: 50 };
    const chartWidth = width - margin.left - margin.right;
    const chartHeight = height - margin.top - margin.bottom;
    const maxValue = Math.max(...values);

    // Crear un grupo general para desplazar el sistema de coordenadas según márgenes
    const g = createSvgElement('g', {
      transform: `translate(${margin.left},${margin.top})`,
    });
    svg.appendChild(g);

    // Funciones de escala para convertir valores a coordenadas
    const xScale = (index) => {
      if (values.length === 1) return chartWidth / 2;
      return (chartWidth / (values.length - 1)) * index;
    };
    const yScale = (val) => chartHeight - (val / maxValue) * chartHeight;

    // Construir una ruta para el área bajo la curva
    let areaPath = `M0,${chartHeight} `;
    // Construir la polilínea de los puntos
    let linePath = '';
    values.forEach((val, idx) => {
      const x = xScale(idx);
      const y = yScale(val);
      linePath += `${x},${y} `;
    });
    areaPath += linePath + `${chartWidth},${chartHeight} Z`;

    // Definir un degradado para el área bajo la curva
    const defs = createSvgElement('defs');
    const linearGradient = createSvgElement('linearGradient', {
      id: 'gradientFill',
      x1: '0%', y1: '0%', x2: '0%', y2: '100%',
    });
    const stop1 = createSvgElement('stop', { offset: '0%', 'stop-color': 'rgba(41,205,242,0.4)' });
    const stop2 = createSvgElement('stop', { offset: '100%', 'stop-color': 'rgba(41,205,242,0)' });
    linearGradient.appendChild(stop1);
    linearGradient.appendChild(stop2);
    defs.appendChild(linearGradient);
    svg.appendChild(defs);

    // Dibujar área bajo la curva
    const area = createSvgElement('path', {
      d: areaPath.trim(),
      fill: 'url(#gradientFill)',
    });
    g.appendChild(area);

    // Dibujar línea principal
    const polyline = createSvgElement('polyline', {
      points: linePath.trim(),
      fill: 'none',
      stroke: 'rgba(41,205,242,1)',
      'stroke-width': 2,
    });
    g.appendChild(polyline);

    // Dibujar puntos individuales
    values.forEach((val, idx) => {
      const cx = xScale(idx);
      const cy = yScale(val);
      const circle = createSvgElement('circle', {
        cx: cx,
        cy: cy,
        r: 4,
        fill: 'rgba(242,174,46,1)',
        stroke: 'rgba(242,174,46,1)',
      });
      g.appendChild(circle);
    });

    // Dibujar ejes X y Y
    // Eje X
    const xAxis = createSvgElement('line', {
      x1: 0,
      y1: chartHeight,
      x2: chartWidth,
      y2: chartHeight,
      stroke: 'rgba(11,122,191,0.5)',
    });
    g.appendChild(xAxis);
    // Eje Y
    const yAxis = createSvgElement('line', {
      x1: 0,
      y1: 0,
      x2: 0,
      y2: chartHeight,
      stroke: 'rgba(11,122,191,0.5)',
    });
    g.appendChild(yAxis);

    // Añadir etiquetas y marcas en el eje X
    labels.forEach((lbl, idx) => {
      const x = xScale(idx);
      // Marca
      const tick = createSvgElement('line', {
        x1: x,
        y1: chartHeight,
        x2: x,
        y2: chartHeight + 6,
        stroke: 'rgba(11,122,191,0.5)',
      });
      g.appendChild(tick);
      // Texto
      const text = createSvgElement('text', {
        x: x,
        y: chartHeight + 20,
        'text-anchor': 'middle',
        'font-family': 'Open Sans',
        'font-size': 12,
        fill: '#ffffff',
      });
      text.textContent = lbl;
      g.appendChild(text);
    });

    // Añadir etiquetas y marcas en el eje Y
    const ticks = 5;
    for (let i = 0; i <= ticks; i++) {
      const val = (maxValue / ticks) * i;
      const y = chartHeight - (val / maxValue) * chartHeight;
      // Marca
      const tick = createSvgElement('line', {
        x1: -6,
        y1: y,
        x2: 0,
        y2: y,
        stroke: 'rgba(11,122,191,0.5)',
      });
      g.appendChild(tick);
      // Texto
      const text = createSvgElement('text', {
        x: -10,
        y: y + 4,
        'text-anchor': 'end',
        'font-family': 'Open Sans',
        'font-size': 12,
        fill: '#ffffff',
      });
      text.textContent = '$' + val.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
      g.appendChild(text);
    }
  }

  /**
   * Crea un elemento SVG con los atributos especificados.
   * @param {string} tag Nombre del elemento SVG
   * @param {Object} attrs Atributos para aplicar al elemento
   * @returns {SVGElement}
   */
  function createSvgElement(tag, attrs = {}) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs).forEach((key) => {
      el.setAttribute(key, attrs[key]);
    });
    return el;
  }
});


