import {
  Sequelize,
  Model,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
  ForeignKey,
  NonAttribute,
} from 'sequelize';

export class Service extends Model<
  InferAttributes<Service>,
  InferCreationAttributes<Service>
> {
  [x: string]: any;
  declare serviceId: CreationOptional<number>;
  declare name: string;
  declare nameAr: CreationOptional<string>;
  declare level: CreationOptional<number>;
declare parentId: ForeignKey<Service['serviceId']> | null;
  declare icon: CreationOptional<string>;

  // relations
  declare parent?: NonAttribute<Service>;
  declare children?: NonAttribute<Service[]>;
}

export function initializeService(sequelize: Sequelize) {
  Service.init(
    {
      serviceId: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        field: 'service_id',
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      nameAr: {
        type: DataTypes.STRING,
        field: 'name_ar',
      },
      level: {
        type: DataTypes.INTEGER,
      },
      parentId: {
        type: DataTypes.INTEGER,
        field: 'parent_id',
        allowNull: true,
      },
      icon: {
        type: DataTypes.STRING,
      },
    },
    {
      tableName: 'services',
      underscored: true,
      sequelize,
    },
  );
}

export function establishRelationsService() {
  Service.belongsTo(Service, {
    foreignKey: 'parentId',
    as: 'parent',
  });

  Service.hasMany(Service, {
    foreignKey: 'parentId',
    as: 'children',
  });
}
