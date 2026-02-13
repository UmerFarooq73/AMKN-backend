import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey } from 'sequelize';
import { Consultant } from './consultant';

export class LicensesCertificates extends Model<InferAttributes<LicensesCertificates>, InferCreationAttributes<LicensesCertificates>> {
  declare licenseId: CreationOptional<number>;
  declare certificateName: string;
  declare issuer: string;
  declare dateIssued: Date;
  declare expiryDate?: CreationOptional<Date>;
  declare file_path?: CreationOptional<string>; // Path to the document file
  declare credential_url?: CreationOptional<string>; // URL to validate the credential
  declare credential_id?: CreationOptional<string>; // Unique identifier of the credential
  declare consultantId: ForeignKey<Consultant['consultantId']>;
}

export function initializeLicensesCertificates(sequelize: Sequelize) {
  LicensesCertificates.init(
    {
      licenseId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        primaryKey: true,
        autoIncrement: true,
      },
      certificateName: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      issuer: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      dateIssued: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      expiryDate: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      file_path: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      credential_url: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      credential_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      consultantId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
    },
    {
      underscored: true,
      tableName: 'licenses_certificates',
      sequelize,
    },
  );
}

export function establishRelationsLicensesCertificates() {
  Consultant.hasMany(LicensesCertificates, {
    foreignKey: 'consultantId',
    as: 'licensesCertificates',
  });

  LicensesCertificates.belongsTo(Consultant, {
    foreignKey: 'consultantId',
    as: 'consultant',
  });
}
