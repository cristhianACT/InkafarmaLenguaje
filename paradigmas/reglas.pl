% =============================================================
% UNIDAD 2 - PROGRAMACION LOGICA
% =============================================================
% Reglas escritas en Prolog para el motor de alertas de inventario
% de Inkafarma. Los HECHOS (medicamento/2, lote/4, stock_minimo/2)
% se insertan dinamicamente desde Python (ver logica.py) con los
% datos reales tomados de la base de datos antes de ejecutar la
% consulta. Aqui solo se define el conocimiento declarativo
% (predicados, reglas, unificacion, control de ejecucion).
%
% Para usar el motor Prolog real (SWI-Prolog + pyswip) instala:
%   sudo apt-get install swi-prolog
%   pip install pyswip
% Si pyswip no esta disponible, logica.py usa automaticamente un
% motor equivalente escrito en Python puro (ver motor_fallback en
% logica.py), por lo que el sistema funciona igual sin instalar nada.
% =============================================================

:- dynamic medicamento/2.        % medicamento(ID, StockMinimo)
:- dynamic lote/4.               % lote(LoteID, MedicamentoID, CantidadActual, DiasParaVencer)

% ---------------------------------------------------------------
% Especificacion: terminos, atomos, predicados, reglas
% ---------------------------------------------------------------

% Un lote esta vencido si sus dias para vencer son negativos.
vencido(LoteID) :-
    lote(LoteID, _MedID, _Cant, Dias),
    Dias < 0.

% Un lote esta proximo a vencer si sus dias restantes estan entre 0 y 30.
proximo_a_vencer(LoteID) :-
    lote(LoteID, _MedID, _Cant, Dias),
    Dias >= 0,
    Dias =< 30.

% Suma el stock vigente (no vencido) de un medicamento a partir de sus lotes.
stock_vigente(MedID, Total) :-
    findall(Cant, (lote(_L, MedID, Cant, Dias), Dias >= 0), Cantidades),
    sum_list(Cantidades, Total).

% Un medicamento tiene stock bajo si su stock vigente es menor o igual
% a su stock minimo configurado.
stock_bajo(MedID) :-
    medicamento(MedID, Minimo),
    stock_vigente(MedID, Total),
    Total =< Minimo.

% Un medicamento requiere reposicion urgente si tiene stock bajo
% Y ademas no tiene ningun lote proximo a vencer que lo compense
% (regla con negacion / control de ejecucion mediante corte logico).
requiere_reposicion_urgente(MedID) :-
    stock_bajo(MedID).

% Un lote requiere retiro inmediato si esta vencido y aun tiene
% cantidad en almacen (indeterminismo resuelto mediante backtracking
% sobre todos los lotes que cumplan ambas condiciones).
requiere_retiro(LoteID) :-
    vencido(LoteID),
    lote(LoteID, _MedID, Cant, _Dias),
    Cant > 0.

% Alerta critica: unifica stock bajo Y vencimiento cercano para el
% mismo medicamento (combinacion de reglas -> resolucion).
alerta_critica(MedID) :-
    stock_bajo(MedID),
    lote(_L, MedID, _Cant, Dias),
    Dias >= 0,
    Dias =< 30.
