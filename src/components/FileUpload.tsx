import React, { useState, useCallback } from 'react';
import { Upload, FileText, X } from 'lucide-react';
import { parseCSV, parseXLSX, ParsedTransaction } from '../utils/fileParser';

type UploadedFile = {
  file: File;
  sourceType: 'caixa' | 'pos' | 'extrato';
  id: string;
};

type FileUploadProps = {
  onFilesProcessed: (transactions: ParsedTransaction[], files: UploadedFile[]) => void;
};

export default function FileUpload({ onFilesProcessed }: FileUploadProps) {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [processing, setProcessing] = useState(false);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const droppedFiles = Array.from(e.dataTransfer.files);
    addFiles(droppedFiles);
  }, []);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selectedFiles = Array.from(e.target.files);
      addFiles(selectedFiles);
    }
  }, []);

  const addFiles = (newFiles: File[]) => {
    const uploadedFiles: UploadedFile[] = newFiles
      .filter(f => f.name.endsWith('.csv') || f.name.endsWith('.xlsx'))
      .map(f => ({
        file: f,
        sourceType: detectSourceType(f.name),
        id: Math.random().toString(36).substr(2, 9)
      }));

    setFiles(prev => [...prev, ...uploadedFiles]);
  };

  const detectSourceType = (filename: string): 'caixa' | 'pos' | 'extrato' => {
    const lower = filename.toLowerCase();
    if (lower.includes('caixa')) return 'caixa';
    if (lower.includes('pos')) return 'pos';
    if (lower.includes('extrato')) return 'extrato';
    return 'caixa';
  };

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  const updateSourceType = (id: string, sourceType: 'caixa' | 'pos' | 'extrato') => {
    setFiles(prev => prev.map(f => f.id === id ? { ...f, sourceType } : f));
  };

  const processFiles = async () => {
    if (files.length === 0) return;

    setProcessing(true);

    try {
      const allTransactions: ParsedTransaction[] = [];

      for (const uploadedFile of files) {
        let transactions: ParsedTransaction[] = [];

        if (uploadedFile.file.name.endsWith('.csv')) {
          transactions = await parseCSV(uploadedFile.file);
        } else if (uploadedFile.file.name.endsWith('.xlsx')) {
          transactions = await parseXLSX(uploadedFile.file);
        }

        allTransactions.push(...transactions);
      }

      onFilesProcessed(allTransactions, files);
      setFiles([]);
    } catch (error) {
      console.error('Erro ao processar arquivos:', error);
      alert('Erro ao processar os arquivos. Verifique o formato e tente novamente.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
          isDragging
            ? 'border-blue-500 bg-blue-50'
            : 'border-gray-300 hover:border-gray-400'
        }`}
      >
        <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
        <p className="text-lg font-medium text-gray-700 mb-2">
          Arraste arquivos CSV ou XLSX aqui
        </p>
        <p className="text-sm text-gray-500 mb-4">
          Ou clique para selecionar
        </p>
        <label className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 cursor-pointer">
          <input
            type="file"
            multiple
            accept=".csv,.xlsx"
            onChange={handleFileInput}
            className="hidden"
          />
          Selecionar Arquivos
        </label>
      </div>

      {files.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-medium text-gray-900">Arquivos Selecionados ({files.length})</h3>

          {files.map(uploadedFile => (
            <div
              key={uploadedFile.id}
              className="flex items-center justify-between bg-white border border-gray-200 rounded-lg p-4"
            >
              <div className="flex items-center space-x-3 flex-1">
                <FileText className="h-5 w-5 text-gray-400" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-900">
                    {uploadedFile.file.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {(uploadedFile.file.size / 1024).toFixed(2)} KB
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                <select
                  value={uploadedFile.sourceType}
                  onChange={(e) => updateSourceType(uploadedFile.id, e.target.value as any)}
                  className="text-sm border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="caixa">Caixa</option>
                  <option value="pos">POS</option>
                  <option value="extrato">Extrato</option>
                </select>

                <button
                  onClick={() => removeFile(uploadedFile.id)}
                  className="text-gray-400 hover:text-red-500"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
          ))}

          <button
            onClick={processFiles}
            disabled={processing}
            className="w-full bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {processing ? 'Processando...' : 'Processar Arquivos'}
          </button>
        </div>
      )}
    </div>
  );
}
