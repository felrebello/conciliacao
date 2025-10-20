import React, { useState, useEffect } from 'react';
import { Settings, Plus, Trash2, Save } from 'lucide-react';
import { firestoreService, OperatorConfig, ReconciliationConfig } from '../lib/firebase';

type ConfigPanelProps = {
  companyId: string;
};

export default function ConfigPanel({ companyId }: ConfigPanelProps) {
  const [operatorConfigs, setOperatorConfigs] = useState<OperatorConfig[]>([]);
  const [reconciliationConfig, setReconciliationConfig] = useState<ReconciliationConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [newOperator, setNewOperator] = useState({
    operator_name: '',
    card_brand: '',
    payment_method: '',
    expected_fee_percent: 0,
    settlement_days: 1
  });

  useEffect(() => {
    loadConfigs();
  }, [companyId]);

  const loadConfigs = async () => {
    try {
      setLoading(true);

      // Carregar configurações de operadoras
      const operators = await firestoreService.getOperatorConfigs(companyId);
      setOperatorConfigs(operators);

      // Carregar configuração de reconciliação
      const reconConfig = await firestoreService.getReconciliationConfig(companyId);

      if (reconConfig) {
        setReconciliationConfig(reconConfig);
      } else {
        // Configuração padrão se não existir
        setReconciliationConfig({
          id: '',
          company_id: companyId,
          card_date_tolerance_days: 2,
          pix_date_tolerance_days: 2,
          cash_tolerance_percent: 2.0,
          auto_reconcile: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error('Erro ao carregar configurações:', error);
    } finally {
      setLoading(false);
    }
  };

  const addOperatorConfig = async () => {
    if (!newOperator.operator_name || !newOperator.payment_method) {
      alert('Preencha pelo menos o nome da operadora e forma de pagamento');
      return;
    }

    try {
      const newConfig = await firestoreService.createOperatorConfig({
        company_id: companyId,
        operator_name: newOperator.operator_name,
        card_brand: newOperator.card_brand || undefined,
        payment_method: newOperator.payment_method,
        expected_fee_percent: newOperator.expected_fee_percent,
        settlement_days: newOperator.settlement_days,
        created_at: new Date().toISOString()
      });

      setOperatorConfigs([...operatorConfigs, newConfig]);

      setNewOperator({
        operator_name: '',
        card_brand: '',
        payment_method: '',
        expected_fee_percent: 0,
        settlement_days: 1
      });

      alert('Configuração de operadora adicionada!');
    } catch (error) {
      console.error('Erro ao adicionar configuração:', error);
      alert('Erro ao salvar configuração');
    }
  };

  const deleteOperatorConfig = async (configId: string) => {
    if (!confirm('Tem certeza que deseja remover esta configuração?')) return;

    try {
      await firestoreService.deleteOperatorConfig(configId);
      setOperatorConfigs(operatorConfigs.filter(c => c.id !== configId));
      alert('Configuração removida!');
    } catch (error) {
      console.error('Erro ao deletar configuração:', error);
      alert('Erro ao remover configuração');
    }
  };

  const saveReconciliationConfig = async () => {
    if (!reconciliationConfig) return;

    try {
      setSaving(true);

      if (reconciliationConfig.id) {
        // Atualizar configuração existente
        await firestoreService.updateReconciliationConfig(
          reconciliationConfig.id,
          {
            cash_tolerance_percent: reconciliationConfig.cash_tolerance_percent,
            card_date_tolerance_days: reconciliationConfig.card_date_tolerance_days,
            pix_date_tolerance_days: reconciliationConfig.pix_date_tolerance_days,
            auto_reconcile: reconciliationConfig.auto_reconcile,
            updated_at: new Date().toISOString()
          }
        );
      } else {
        // Criar nova configuração
        const newConfig = await firestoreService.createReconciliationConfig({
          company_id: companyId,
          cash_tolerance_percent: reconciliationConfig.cash_tolerance_percent,
          card_date_tolerance_days: reconciliationConfig.card_date_tolerance_days,
          pix_date_tolerance_days: reconciliationConfig.pix_date_tolerance_days,
          auto_reconcile: reconciliationConfig.auto_reconcile,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
        setReconciliationConfig(newConfig);
      }

      alert('Configurações de conciliação salvas!');
    } catch (error) {
      console.error('Erro ao salvar configurações:', error);
      alert('Erro ao salvar');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Carregando configurações...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex items-center mb-6">
          <Settings className="h-6 w-6 text-blue-600 mr-3" />
          <h2 className="text-2xl font-bold text-gray-900">
            Configurações Gerais de Conciliação
          </h2>
        </div>

        {reconciliationConfig && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tolerância para Dinheiro (%)
              </label>
              <input
                type="number"
                step="0.1"
                value={reconciliationConfig.cash_tolerance_percent}
                onChange={(e) =>
                  setReconciliationConfig({
                    ...reconciliationConfig,
                    cash_tolerance_percent: parseFloat(e.target.value)
                  })
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="text-sm text-gray-500 mt-1">
                Diferença aceitável entre valores em dinheiro (ex: 2%)
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Janela de Dias para Cartão
              </label>
              <input
                type="number"
                value={reconciliationConfig.card_date_tolerance_days}
                onChange={(e) =>
                  setReconciliationConfig({
                    ...reconciliationConfig,
                    card_date_tolerance_days: parseInt(e.target.value)
                  })
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="text-sm text-gray-500 mt-1">
                Dias para buscar transações de cartão (ex: D a D+2)
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Janela de Dias para PIX
              </label>
              <input
                type="number"
                value={reconciliationConfig.pix_date_tolerance_days}
                onChange={(e) =>
                  setReconciliationConfig({
                    ...reconciliationConfig,
                    pix_date_tolerance_days: parseInt(e.target.value)
                  })
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="text-sm text-gray-500 mt-1">
                Dias para buscar transações PIX (geralmente 0 ou 1)
              </p>
            </div>

            <div className="flex items-center">
              <input
                type="checkbox"
                id="auto_reconcile"
                checked={reconciliationConfig.auto_reconcile}
                onChange={(e) =>
                  setReconciliationConfig({
                    ...reconciliationConfig,
                    auto_reconcile: e.target.checked
                  })
                }
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <label htmlFor="auto_reconcile" className="ml-2 text-sm text-gray-700">
                Conciliação automática após upload
              </label>
            </div>

            <button
              onClick={saveReconciliationConfig}
              disabled={saving}
              className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Salvando...' : 'Salvar Configurações'}
            </button>
          </div>
        )}
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-xl font-bold text-gray-900 mb-4">
          Configurações de Operadoras
        </h3>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <p className="text-sm text-blue-800">
            Configure as taxas esperadas para cada operadora e forma de pagamento.
            Isso ajuda a identificar divergências automaticamente.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
          <input
            type="text"
            placeholder="Operadora (ex: Stone)"
            value={newOperator.operator_name}
            onChange={(e) =>
              setNewOperator({ ...newOperator, operator_name: e.target.value })
            }
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="text"
            placeholder="Bandeira (ex: Visa)"
            value={newOperator.card_brand}
            onChange={(e) =>
              setNewOperator({ ...newOperator, card_brand: e.target.value })
            }
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="text"
            placeholder="Forma (ex: Crédito)"
            value={newOperator.payment_method}
            onChange={(e) =>
              setNewOperator({ ...newOperator, payment_method: e.target.value })
            }
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="number"
            step="0.01"
            placeholder="Taxa %"
            value={newOperator.expected_fee_percent}
            onChange={(e) =>
              setNewOperator({
                ...newOperator,
                expected_fee_percent: parseFloat(e.target.value)
              })
            }
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="number"
            placeholder="Dias (D+X)"
            value={newOperator.settlement_days}
            onChange={(e) =>
              setNewOperator({
                ...newOperator,
                settlement_days: parseInt(e.target.value)
              })
            }
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <button
          onClick={addOperatorConfig}
          className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors mb-6"
        >
          <Plus className="h-4 w-4" />
          Adicionar Configuração
        </button>

        {operatorConfigs.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            Nenhuma configuração de operadora cadastrada ainda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Operadora</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Bandeira</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Forma</th>
                  <th className="text-right py-3 px-4 font-semibold text-gray-700">Taxa %</th>
                  <th className="text-right py-3 px-4 font-semibold text-gray-700">Prazo (Dias)</th>
                  <th className="text-center py-3 px-4 font-semibold text-gray-700">Ações</th>
                </tr>
              </thead>
              <tbody>
                {operatorConfigs.map((config) => (
                  <tr key={config.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4">{config.operator_name}</td>
                    <td className="py-3 px-4">{config.card_brand || '-'}</td>
                    <td className="py-3 px-4">{config.payment_method}</td>
                    <td className="py-3 px-4 text-right">{config.expected_fee_percent.toFixed(2)}%</td>
                    <td className="py-3 px-4 text-right">D+{config.settlement_days}</td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => deleteOperatorConfig(config.id)}
                        className="text-red-600 hover:text-red-700 transition-colors"
                        title="Remover"
                      >
                        <Trash2 className="h-4 w-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}